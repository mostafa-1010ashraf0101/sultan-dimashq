import { initializeApp } from "https://www.gstatic.com/firebasejs/12.13.0/firebase-app.js";
import { 
    getFirestore, 
    collection, 
    addDoc, 
    deleteDoc, 
    doc, 
    updateDoc, 
    onSnapshot, 
    query, 
    orderBy, 
    serverTimestamp 
} from "https://www.gstatic.com/firebasejs/12.13.0/firebase-firestore.js";

const firebaseConfig = {
    apiKey: "AIzaSyAjgnj39eyfMBhPjcfDq1wpe1YVaUUzfJ4",
    authDomain: "soltan-store-7ac80.firebaseapp.com",
    projectId: "soltan-store-7ac80",
    storageBucket: "soltan-store-7ac80.firebasestorage.app",
    messagingSenderId: "1076775702910",
    appId: "1:1076775702910:web:edf828aae06a1a3814232f",
    measurementId: "G-G40BZQTX01"
};

const app = initializeApp(firebaseConfig);
const db = getFirestore(app);

let selectedIngredients = {};
let dbProducts = [];
let currentCategoryFilter = 'all';

window.changeQty = changeQty;
window.submitOrder = submitOrder;
window.addProduct = addProduct;
window.deleteProduct = deleteProduct;
window.updateStatus = updateStatus;
window.saveOrderNote = saveOrderNote;
window.deleteOrderCS = deleteOrderCS;
window.filterCategory = filterCategory;

const DEFAULT_FALLBACK_IMAGE = 'https://images.unsplash.com/photo-1596560548464-f01068e3c118?auto=format&fit=crop&q=80&w=300';

// ==================== [ 1. واجهة العميل ] ====================

if (document.getElementById('products-render-area')) {
    onSnapshot(collection(db, "products"), (snapshot) => {
        dbProducts = [];
        snapshot.forEach(d => {
            dbProducts.push({ id: d.id, ...d.data() });
        });
        renderStoreProducts();
        updateUI();
    });
}

function filterCategory(category, element) {
    currentCategoryFilter = category;
    document.querySelectorAll('.cat-btn').forEach(b => b.classList.remove('active'));
    if (element) element.classList.add('active');
    renderStoreProducts();
}

function renderStoreProducts() {
    const area = document.getElementById('products-render-area');
    if (!area) return;
    area.innerHTML = '';

    const filtered = dbProducts.filter(p => {
        if (currentCategoryFilter === 'all') return true;
        return (p.category || '').toLowerCase() === currentCategoryFilter;
    });

    if (filtered.length === 0) {
        area.innerHTML = `<p style="text-align:center; color:#6d7175; padding:40px; grid-column:1/-1;">لا توجد أصناف في هذا القسم حالياً.</p>`;
        return;
    }

    let htmlContent = '';
    filtered.forEach(prod => {
        const currentWeight = selectedIngredients[prod.id] || 0;
        const imageSrc = prod.imgUrl && prod.imgUrl.trim() !== '' ? prod.imgUrl.trim() : DEFAULT_FALLBACK_IMAGE;

        htmlContent += `
            <div class="product-card">
                <div class="product-image-wrapper">
                    <img src="${imageSrc}" onerror="this.onerror=null; this.src='${DEFAULT_FALLBACK_IMAGE}';" alt="${prod.name}">
                </div>
                <div class="product-info">
                    <div>
                        <div class="product-name">${prod.name}</div>
                        <div class="product-price">${prod.pricePerKg} ج.م <span style="font-size:12px; color:#777;">/ كيلو</span></div>
                    </div>
                    <div class="qty-controls">
                        <button class="qty-btn" onclick="window.changeQty('${prod.id}', -250)">-</button>
                        <span class="qty-text">${currentWeight > 0 ? (currentWeight >= 1000 ? (currentWeight/1000)+' كجم' : currentWeight+' جرام') : 'إضافة'}</span>
                        <button class="qty-btn" onclick="window.changeQty('${prod.id}', 250)">+</button>
                    </div>
                </div>
            </div>
        `;
    });
    area.innerHTML = htmlContent;
}

function changeQty(prodId, amount) {
    const currentWeight = selectedIngredients[prodId] || 0;
    if (currentWeight + amount < 0) return;
    if (currentWeight + amount === 0) {
        delete selectedIngredients[prodId];
    } else {
        selectedIngredients[prodId] = currentWeight + amount;
    }
    renderStoreProducts();
    updateUI();
}

function updateUI() {
    const totalWeight = Object.values(selectedIngredients).reduce((a, b) => a + b, 0);
    const badge = document.getElementById('cart-count-badge');
    if (badge) badge.innerText = Object.keys(selectedIngredients).length;

    const cartContainer = document.getElementById('cart-items-container');
    if (cartContainer) {
        cartContainer.innerHTML = '';
        if (Object.keys(selectedIngredients).length === 0) {
            cartContainer.innerHTML = `<p style="text-align:center; color:#888; padding:40px 0;">السلة فارغة، أضف بعض المنتجات الفاخرة.</p>`;
        } else {
            Object.keys(selectedIngredients).forEach(id => {
                const p = dbProducts.find(x => x.id === id);
                if (p) {
                    const w = selectedIngredients[id];
                    const itemCost = Math.round((w / 1000) * p.pricePerKg);
                    const div = document.createElement('div');
                    div.className = 'cart-item-row';
                    div.innerHTML = `
                        <div>
                            <span style="font-weight:700; display:block;">${p.name}</span>
                            <span style="font-size:12px; color:#6d7175;">${w >= 1000 ? (w/1000)+' كجم' : w+' جرام'} × ${p.pricePerKg} ج.م</span>
                        </div>
                        <span style="font-weight:800;">${itemCost} ج.م</span>
                    `;
                    cartContainer.appendChild(div);
                }
            });
        }
    }

    let shippingCost = totalWeight >= 1000 ? 0 : (totalWeight > 0 ? 40 : 0);
    const shippingLabel = document.getElementById('shipping-cost-label');
    if (shippingLabel) {
        shippingLabel.innerText = shippingCost === 0 && totalWeight > 0 ? "مجاني 🎁" : `${shippingCost} ج.م`;
        shippingLabel.style.color = shippingCost === 0 && totalWeight > 0 ? "#008060" : "#1a1c1d";
    }

    let price = 0;
    dbProducts.forEach(p => {
        if (selectedIngredients[p.id]) price += (selectedIngredients[p.id] / 1000) * p.pricePerKg;
    });

    const finalTotal = price > 0 ? Math.round(price) + shippingCost : 0;
    if (document.getElementById('total-weight')) {
        document.getElementById('total-weight').innerText = totalWeight >= 1000 ? `${(totalWeight / 1000).toFixed(2)} كيلو` : `${totalWeight} جرام`;
    }
    if (document.getElementById('total-price')) document.getElementById('total-price').innerText = `${finalTotal} ج.م`;

    const btnCheckout = document.getElementById('btn-checkout');
    if (btnCheckout) btnCheckout.disabled = (totalWeight === 0);
}

async function submitOrder() {
    const name = document.getElementById('cust-name').value.trim();
    const phone = document.getElementById('cust-phone').value.trim();
    const addr = document.getElementById('cust-address').value.trim();

    if (!name || !phone || !addr) {
        alert("من فضلك استكمل بيانات الشحن!");
        return;
    }

    let desc = "";
    Object.keys(selectedIngredients).forEach(id => {
        const p = dbProducts.find(x => x.id === id);
        if (p) {
            const w = selectedIngredients[id];
            desc += `${p.name} (${w >= 1000 ? (w/1000)+'كجم' : w+'جم'}), `;
        }
    });

    const priceText = document.getElementById('total-price').innerText;
    const priceNumber = parseInt(priceText.replace(/[^0-9]/g, '')) || 0;

    try {
        await addDoc(collection(db, "orders"), {
            customerName: name,
            phone: phone,
            address: addr,
            details: desc.slice(0, -2),
            price: priceText,
            priceNumber: priceNumber, 
            status: "انتظار التجهيز",
            notes: "",
            timestamp: serverTimestamp()
        });

        alert("🛍️ تم تأكيد طلبك بنجاح وجاري نقله للكول سنتر!");
        selectedIngredients = {};
        if(window.toggleCart) window.toggleCart(false);
        renderStoreProducts();
        updateUI();
        document.getElementById('cust-name').value = '';
        document.getElementById('cust-phone').value = '';
        document.getElementById('cust-address').value = '';
    } catch (e) {
        alert("حدث خطأ أثناء إرسال الطلب.");
    }
}

// ==================== [ 2. موديول لوحة الإدارة والأدمن ] ====================

async function addProduct() {
    const name = document.getElementById('p-name').value.trim();
    const price = document.getElementById('p-price').value.trim();
    let imgUrl = document.getElementById('p-img').value.trim();
    const color = document.getElementById('p-color').value;
    const cat = document.getElementById('p-category').value;

    if (!name || !price) {
        alert("يرجى إدخال اسم الصنف وسعر الكيلو!");
        return;
    }

    // المعالج الذكي التلقائي لروابط جوجل درايف وتحويلها إلى سيرفر lh3 المضمون لايف
    if (imgUrl.includes("drive.google.com")) {
        let fileId = "";
        const matchD = imgUrl.match(/\/d\/([a-zA-Z0-9_-]+)/);
        const matchId = imgUrl.match(/id=([a-zA-Z0-9_-]+)/);
        
        if (matchD && matchD[1]) {
            fileId = matchD[1];
        } else if (matchId && matchId[1]) {
            fileId = matchId[1];
        }

        if (fileId) {
            imgUrl = `https://lh3.googleusercontent.com/d/${fileId}`;
        }
    }

    try {
        await addDoc(collection(db, "products"), {
            name,
            pricePerKg: parseInt(price),
            imgUrl: imgUrl || '',
            color,
            category: cat
        });
        document.getElementById('p-name').value = '';
        document.getElementById('p-price').value = '';
        document.getElementById('p-img').value = '';
        alert("🚀 تم تحويل الرابط تلقائيًا ونشر الصنف بنجاح!");
    } catch (e) {
        console.error(e);
    }
}

window.listenToProductsAdmin = function () {
    onSnapshot(collection(db, "products"), (snap) => {
        const list = document.getElementById('admin-list');
        if (!list) return;
        list.innerHTML = '';
        snap.forEach(d => {
            const p = d.data();
            const row = document.createElement('div');
            row.className = 'p-row';
            row.innerHTML = `
                <div style="display:flex; align-items:center; gap:12px;">
                    <img src="${p.imgUrl || DEFAULT_FALLBACK_IMAGE}" onerror="this.onerror=null; this.src='${DEFAULT_FALLBACK_IMAGE}';" class="p-thumb">
                    <div>
                        <strong>${p.name}</strong>
                        <div style="font-size:12px; color:#6d7175;">السعر: ${p.pricePerKg} ج.م | القسم: ${p.category}</div>
                    </div>
                </div>
                <button class="btn-delete" onclick="window.deleteProduct('${d.id}')">حذف الصنف</button>
            `;
            list.appendChild(row);
        });
    });

    onSnapshot(collection(db, "orders"), (ordersSnap) => {
        let revenue = 0;
        ordersSnap.forEach(o => {
            const data = o.data();
            if(data.status === "تم التوصيل ✔️") {
                revenue += data.priceNumber || 0;
            }
        });
        if (document.getElementById('total-revenue-stat')) document.getElementById('total-revenue-stat').innerText = `${revenue.toLocaleString('ar-EG')} ج.م`;
        if (document.getElementById('total-orders-stat')) document.getElementById('total-orders-stat').innerText = `${ordersSnap.size} طلبية`;
    });
};

// ==================== [ 3. موديول استقبال الطلبات والعمليات (CS اللوجستية) ] ====================

window.listenToOrdersCS = function () {
    const q = query(collection(db, "orders"), orderBy("timestamp", "desc"));
    onSnapshot(q, (snap) => {
        const countBadge = document.getElementById('orders-count');
        if (countBadge) countBadge.innerText = `${snap.size} أوردر نشط حالياً`;

        const body = document.getElementById('cs-orders-body');
        if (!body) return;
        body.innerHTML = '';

        if (snap.size === 0) {
            body.innerHTML = `<tr><td colspan="8" style="text-align:center; padding:30px; color:#6d7175;">لا توجد أوردرات صادرة.</td></tr>`;
            return;
        }

        snap.forEach(d => {
            const o = d.data();
            let badgeStyle = "status-badge";
            if (o.status === "تم التوصيل ✔️") badgeStyle += " status-success";
            if (o.status === "جاري التحضير" || o.status === "مع الدليفري") badgeStyle += " status-progress";

            const tr = document.createElement('tr');
            tr.innerHTML = `
                <td style="font-weight:700;">${o.customerName}</td>
                <td style="direction:ltr; font-weight:600;">${o.phone}</td>
                <td style="font-size:13px; max-width:180px;">${o.address}</td>
                <td style="color:#008060; font-weight:600; font-size:13px;">${o.details}</td>
                <td style="font-weight:800;">${o.price}</td>
                <td><span class="${badgeStyle}">${o.status}</span></td>
                <td>
                    <input type="text" class="note-input" id="note-${d.id}" value="${o.notes || ''}" placeholder="أضف ملاحظات الكول سنتر..">
                </td>
                <td>
                    <div style="display:flex; align-items:center; gap:5px;">
                        <select onchange="window.updateStatus('${d.id}', this.value)">
                            <option value="">تغيير الحالة</option>
                            <option value="جاري التحضير">جاري التحضير</option>
                            <option value="مع الدليفري">مع الدليفري</option>
                            <option value="تم التوصيل ✔️">تم التوصيل ✔️</option>
                        </select>
                        <button class="action-btn btn-save" onclick="window.saveOrderNote('${d.id}')">حفظ</button>
                        <button class="action-btn btn-cancel" onclick="window.deleteOrderCS('${d.id}')">إلغاء</button>
                    </div>
                </td>
            `;
            body.appendChild(tr);
        });
    });
};

async function deleteProduct(id) {
    if (confirm("هل تريد حذف هذا الصنف من المخزن؟")) await deleteDoc(doc(db, "products", id));
}

async function updateStatus(id, newStatus) {
    if (!newStatus) return;
    await updateDoc(doc(db, "orders", id), { status: newStatus });
}

async function saveOrderNote(id) {
    const noteVal = document.getElementById(`note-${id}`).value.trim();
    try {
        await updateDoc(doc(db, "orders", id), { notes: noteVal });
        alert("📝 تم حفظ الملاحظة الإدارية على الأوردر بنجاح لايف!");
    } catch(e) {
        alert("خطأ في حفظ الملاحظة");
    }
}

async function deleteOrderCS(id) {
    if (confirm("🚨 هل أنت متأكد من إلغاء وحذف هذا الأوردر تماماً من السيستم؟")) {
        await deleteDoc(doc(db, "orders", id));
    }
}
