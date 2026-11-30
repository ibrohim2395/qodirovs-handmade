(() => {
    "use strict";

    if (typeof PRODUCTS_DATA === "undefined" || typeof CATEGORIES === "undefined") {
        console.error("Mahsulot katalogi yuklanmadi.");
        return;
    }

    const products = PRODUCTS_DATA;
    const grid = document.getElementById("products-grid");
    const catalog = document.querySelector(".catalog");
    const pagination = document.getElementById("pagination");
    const categoryList = document.getElementById("categories");
    const searchInput = document.getElementById("search-input");
    const sortSelect = document.getElementById("sort-select");
    const wishlistCount = document.getElementById("wishlist-count");
    const openWishlistButton = document.getElementById("open-wishlist-btn");
    const cartCount = document.getElementById("cart-count");
    const cartItems = document.getElementById("cart-items");
    const cartTotal = document.getElementById("cart-total");
    const checkoutForm = document.getElementById("checkout-form");
    const checkoutAddressField = document.getElementById("delivery-address-field");
    const checkoutAddress = document.getElementById("c-address");
    const pickupLocation = document.getElementById("pickup-location");
    const stickyCart = document.getElementById("sticky-cart-btn");
    const stickySummary = document.getElementById("sticky-cart-summary");
    const overlay = document.getElementById("modal-overlay");
    const cartPanel = document.getElementById("cart-drawer");
    const quickView = document.getElementById("quick-view");
    const quickViewImage = document.getElementById("quick-view-image");
    const quickViewCategory = document.getElementById("quick-view-category");
    const quickViewTitle = document.getElementById("quick-view-title");
    const quickViewPrice = document.getElementById("quick-view-price");
    const quickViewOldPrice = document.getElementById("quick-view-old-price");
    const quickViewDescription = document.getElementById("quick-view-description");
    const quickViewColors = document.getElementById("quick-view-colors");
    const quickViewSizes = document.getElementById("quick-view-sizes");
    const quickViewAdd = document.getElementById("quick-view-add");
    const quickViewShare = document.getElementById("quick-view-share");
    const galleryThumbnails = document.getElementById("quick-view-gallery-thumbnails");
    const galleryPrev = document.getElementById("quick-gallery-prev");
    const galleryNext = document.getElementById("quick-gallery-next");
    const shareToast = document.getElementById("share-toast");
    const recommendations = document.getElementById("product-recommendations");
    const recommendationsList = document.getElementById("recommendations-list");
    const deliveryReminder = document.getElementById("delivery-reminder");
    const cart = [];
    const ITEMS_PER_PAGE = 50;
    const newestProductThreshold = Math.max(0, Math.max(...products.map(product => Number(product.id) || 0)) - 7);
    let nextCartKey = 1;
    let activeCategory = CATEGORIES[0] || "Barchasi";
    let activePage = 1;
    let quickViewProductId = null;
    let activeVariants = [];
    let selectedVariant = null;
    let activeSizes = [];
    let selectedSize = "";
    let activePanel = null;
    let lastDeliveryMethod = "";
    let wishlistOnly = false;
    let galleryImages = [];
    let galleryIndex = 0;
    let wishlist = new Set();
    try {
        wishlist = new Set(JSON.parse(localStorage.getItem("qodirovs-wishlist") || "[]").map(String));
    } catch (_) {
        wishlist = new Set();
    }

    const productViews = {};
    try {
        Object.assign(productViews, JSON.parse(localStorage.getItem("qodirovs-product-views") || "{}"));
    } catch (_) {}

    function getProductViews(productId) {
        const idStr = String(productId);
        if (!productViews[idStr]) {
            productViews[idStr] = Math.floor(Math.random() * 31) + 15;
            localStorage.setItem("qodirovs-product-views", JSON.stringify(productViews));
        }
        return productViews[idStr];
    }

    function incrementProductViews(productId) {
        const idStr = String(productId);
        getProductViews(idStr);
        productViews[idStr] += 1;
        localStorage.setItem("qodirovs-product-views", JSON.stringify(productViews));
    }

    const formatPrice = amount => `${Number(amount || 0).toLocaleString("uz-UZ")} so'm`;
    const imageUrl = value => encodeURI(String(value || ""));
    const YANDEX_MAP_URL = "https://yandex.ru/maps/org/139309372609?si=ayhuqggr96uc7zv9c2k5mguq2c";
    const GOOGLE_MAP_URL = "https://www.google.com/maps/place/Qodirov's+Handmade/@41.3093936,69.1355248,20z/data=!4m6!3m5!1s0x38ae899e38bfa4c7:0xaca5daaf008e0dfa!8m2!3d41.3094523!4d69.1355343!16s%2Fg%2F11x6dhgvx8?entry=ttu";
    const deliveryMethods = {
        tashkent: {
            label: "🚕 Toshkent ichida — Yandex Go kuryer orqali (1 kun ichida, 100% oldindan to'lov)",
            placeholder: "Tuman, ko'cha, uy raqami (yoki lokatsiya)",
            requiresAddress: true,
            payment: "100% oldindan to'lov"
        },
        bts: {
            label: "📦 Viloyatlarga — BTS pochta orqali (1-3 kun ichida, 100% oldindan to'lov)",
            placeholder: "Viloyat, shahar/tuman va BTS pochta filiali nomi",
            requiresAddress: true,
            payment: "100% oldindan to'lov"
        },
        pickup: {
            label: "🏠 O'zim olib ketaman — Manzilimizga kelib, tanlab ko'rib olib ketish (Nazarbek)",
            address: `O'zbekiston, Toshkent, Nazarbek — Yandex Xarita: ${YANDEX_MAP_URL} — Google Xarita: ${GOOGLE_MAP_URL}`,
            requiresAddress: false,
            payment: "Manzilimizga kelib, ko'rib tanlab to'lov"
        }
    };

    function updateCheckoutMethod() {
        const selected = checkoutForm.querySelector('input[name="delivery-method"]:checked');
        const value = selected ? selected.value : "";
        const method = deliveryMethods[value];
        if (value !== lastDeliveryMethod) {
            checkoutAddress.value = "";
            lastDeliveryMethod = value;
        }
        checkoutAddressField.hidden = !method || !method.requiresAddress;
        checkoutAddress.disabled = !method || !method.requiresAddress;
        checkoutAddress.required = Boolean(method && method.requiresAddress);
        checkoutAddress.placeholder = method ? method.placeholder || "" : "";
        pickupLocation.hidden = value !== "pickup";
        deliveryReminder.hidden = !method;
        if (value === "tashkent" || value === "bts") {
            deliveryReminder.textContent = "💳 Eslatma: Yetkazib berish 100% oldindan to'lov asosida amalga oshiriladi.";
        } else if (value === "pickup") {
            deliveryReminder.innerHTML = "📍 Manzilimizga (Nazarbek) kelib, mahsulotlarni o'zingiz tanlab ko'rib olib ketishingiz mumkin";
        } else {
            deliveryReminder.textContent = "";
        }
    }

    function productColors(product) {
        if (!Array.isArray(product.colors)) return [];
        const colors = [];
        const seen = new Set();
        product.colors.forEach(value => {
            if (typeof value !== "string") return;
            const color = value.trim();
            const key = color.toLocaleLowerCase("uz");
            if (color && !seen.has(key)) {
                colors.push(color);
                seen.add(key);
            }
        });
        return colors;
    }

    function productSizes(product) {
        if (!Array.isArray(product.sizes)) return [];
        const sizes = [];
        const seen = new Set();
        product.sizes.forEach(value => {
            if (typeof value !== "string") return;
            const size = value.trim();
            const key = size.toLocaleLowerCase("uz");
            if (size && !seen.has(key)) {
                sizes.push(size);
                seen.add(key);
            }
        });
        return sizes;
    }

    function productVariants(product) {
        const explicit = [];
        const explicitColors = new Set();
        if (Array.isArray(product.variants)) {
            product.variants.forEach(variant => {
                if (!variant || typeof variant.color !== "string") return;
                const color = variant.color.trim();
                const key = color.toLocaleLowerCase("uz");
                if (!color || explicitColors.has(key)) return;
                explicit.push({
                    color,
                    image: typeof variant.image === "string" && variant.image.trim()
                        ? variant.image.trim()
                        : product.img
                });
                explicitColors.add(key);
            });
        }

        const legacy = productColors(product)
            .filter(color => !explicitColors.has(color.toLocaleLowerCase("uz")))
            .map(color => ({ color, image: product.img }));
        return [...legacy, ...explicit];
    }

    function primaryProductImage(product) {
        return product.image || product.img || (Array.isArray(product.images) ? product.images[0] : "");
    }

    const cartItemName = item => {
        const details = [];
        if (item.selectedColor) details.push(`Rangi: ${item.selectedColor}`);
        if (item.selectedSize) details.push(`O'lcham: ${item.selectedSize}`);
        return `${item.name}${details.length ? ` [${details.join(", ")}]` : ""}`;
    };
    const escapeHTML = value => String(value).replace(/[&<>"']/g, character => ({
        "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
    })[character]);

    function renderCategories() {
        categoryList.innerHTML = CATEGORIES.map(category => `
            <button type="button" class="category-chip${activeCategory === category ? " is-active" : ""}"
                data-category="${escapeHTML(category)}" aria-pressed="${activeCategory === category}">
                ${escapeHTML(category)}
            </button>
        `).join("");
    }

    function paginationPages(totalPages) {
        if (totalPages <= 5) {
            return Array.from({ length: totalPages }, (_, index) => index + 1);
        }

        const pages = new Set([1, totalPages]);
        for (let page = Math.max(1, activePage - 1); page <= Math.min(totalPages, activePage + 1); page += 1) {
            pages.add(page);
        }
        const ordered = [...pages].sort((left, right) => left - right);
        return ordered.reduce((result, page, index) => {
            if (index > 0 && page - ordered[index - 1] > 1) result.push("...");
            result.push(page);
            return result;
        }, []);
    }

    function renderPagination(totalPages) {
        pagination.hidden = totalPages <= 1;
        if (pagination.hidden) {
            pagination.innerHTML = "";
            return;
        }

        const pageButtons = paginationPages(totalPages).map(page => {
            if (page === "...") return `<span class="pagination-ellipsis" aria-hidden="true">...</span>`;
            return `<button class="pagination-button${page === activePage ? " is-active" : ""}"
                type="button" data-page="${page}"${page === activePage ? ' aria-current="page"' : ""}>${page}</button>`;
        }).join("");

        pagination.innerHTML = `
            <button class="pagination-button pagination-direction" type="button" data-page="${activePage - 1}"${activePage === 1 ? " disabled" : ""}>← Oldingi</button>
            <div class="pagination-pages">${pageButtons}</div>
            <button class="pagination-button pagination-direction" type="button" data-page="${activePage + 1}"${activePage === totalPages ? " disabled" : ""}>Keyingi →</button>
        `;
    }

    function renderProducts() {
        const query = searchInput.value.trim().toLocaleLowerCase("uz");
        let filtered = products.filter(product => {
            const matchesCategory = activeCategory === CATEGORIES[0] || product.category === activeCategory;
            const matchesSearch = !query || `${product.name} ${product.category}`.toLocaleLowerCase("uz").includes(query);
            const matchesWishlist = !wishlistOnly || wishlist.has(String(product.id));
            return matchesCategory && matchesSearch && matchesWishlist;
        });
        const sort = sortSelect.value;
        filtered = [...filtered].sort((a, b) => {
            if (sort === "price-asc") return Number(a.price) - Number(b.price);
            if (sort === "price-desc") return Number(b.price) - Number(a.price);
            if (a.top !== b.top) return a.top ? -1 : 1;
            return Number(b.id) - Number(a.id);
        });

        if (!filtered.length) {
            grid.innerHTML = `<div class="empty-state"><i class="fa-solid fa-box-open" aria-hidden="true"></i>Bu kategoriyada mahsulot topilmadi.</div>`;
            renderPagination(0);
            return;
        }

        const totalPages = Math.ceil(filtered.length / ITEMS_PER_PAGE);
        activePage = Math.min(activePage, totalPages);
        const firstProduct = (activePage - 1) * ITEMS_PER_PAGE;
        const visibleProducts = filtered.slice(firstProduct, firstProduct + ITEMS_PER_PAGE);
        grid.innerHTML = visibleProducts.map(product => {
            const hasDiscount = Number(product.oldPrice) > Number(product.price);
            const variants = productVariants(product);
            const sizes = productSizes(product);
            const productImage = primaryProductImage(product);
            const discount = hasDiscount
                ? Math.round((Number(product.oldPrice) - Number(product.price)) / Number(product.oldPrice) * 100)
                : 0;
            const isWishlisted = wishlist.has(String(product.id));
            return `
                <article class="product-card${product.sold ? " is-sold" : ""}">
                    <div class="product-visual">
                        <button class="product-image-button" type="button" data-action="quick-view" data-id="${Number(product.id)}"
                            aria-label="${escapeHTML(product.name)} mahsulotini ko'rish">
                            <img class="product-image" src="${escapeHTML(imageUrl(productImage))}" alt="${escapeHTML(product.name)}"
                                loading="lazy" onerror="this.onerror=null;this.src='https://placehold.co/480x600/f6f1ef/a34f5f?text=Rasm+yo%27q'">
                        </button>
                        <span style="position: absolute; bottom: 8px; left: 8px; background: rgba(0,0,0,0.65); color: #fff; font-size: 11px; font-weight: 600; padding: 3px 8px; border-radius: 10px; z-index: 2;">👁 ${getProductViews(product.id)}</span>
                        ${hasDiscount ? `<span class="sale-badge">-${discount}%</span>` : ""}
                        ${product.top ? `<span class="top-badge">🔥 Top</span>` : (Number(product.id) >= newestProductThreshold ? `<span class="new-badge">Yangi</span>` : "")}
                        <button class="wishlist-button${isWishlisted ? " is-active" : ""}" type="button"
                            data-action="wishlist" data-id="${Number(product.id)}"
                            aria-label="${isWishlisted ? "Sevimlilardan olib tashlash" : "Sevimlilarga qo'shish"}"
                            aria-pressed="${isWishlisted}">
                            ${isWishlisted ? "❤️" : "🤍"}
                        </button>
                        ${product.sold ? `<span class="sold-overlay">SOTILDI</span>` : ""}
                    </div>
                    <div class="product-info">
                        <p class="product-category">${escapeHTML(product.category)}</p>
                        <h2 class="product-name">${escapeHTML(product.name)}</h2>
                        ${product.description ? `<p class="product-description">${escapeHTML(product.description)}</p>` : ""}
                        ${sizes.length ? `<p class="product-size-range">📏 ${escapeHTML(sizes.length > 1 ? `${sizes[0]} - ${sizes[sizes.length - 1]}` : sizes[0])}</p>` : ""}
                        <div class="product-purchase">
                            <div class="product-pricing">
                                <p class="product-price">${formatPrice(product.price)}<span class="price-currency">Narxi</span></p>
                                ${hasDiscount ? `<p class="old-price">${formatPrice(product.oldPrice)}</p>` : ""}
                            </div>
                            ${product.sold
                                ? `<span class="sold-status">Sotilgan</span>`
                                : `<button class="add-button" type="button" data-action="add" data-id="${Number(product.id)}"
                                    aria-label="${escapeHTML(product.name)} savatga qo'shish">
                                    <i class="fa-solid fa-plus" aria-hidden="true"></i>
                                </button>`}
                        </div>
                        ${variants.length > 1 ? `<p class="product-color-count">${variants.length} xil rangda</p>` : ""}
                    </div>
                </article>
            `;
        }).join("");
        renderPagination(totalPages);
    }

    function cartQuantity() {
        return cart.reduce((sum, item) => sum + item.qty, 0);
    }

    function cartAmount() {
        return cart.reduce((sum, item) => sum + item.price * item.qty, 0);
    }

    function updateCart() {
        const quantity = cartQuantity();
        const total = cartAmount();
        cartCount.textContent = quantity;
        cartTotal.textContent = formatPrice(total);
        stickySummary.textContent = `Savatni ko'rish • ${quantity} ta mahsulot — ${formatPrice(total)}`;
        stickyCart.hidden = quantity === 0;

        if (!cart.length) {
            cartItems.innerHTML = `<div class="cart-empty"><div><i class="fa-solid fa-bag-shopping" aria-hidden="true"></i><p>Savatingiz hozircha bo'sh.</p></div></div>`;
            return;
        }

        cartItems.innerHTML = cart.map(item => `
            <article class="cart-item">
                <img class="cart-item-image" src="${escapeHTML(imageUrl(item.img))}" alt="" loading="lazy">
                <div class="cart-item-main">
                    <div class="cart-item-name">${escapeHTML(cartItemName(item))}</div>
                    <div class="cart-item-price">${formatPrice(item.price)}</div>
                    <div class="quantity-controls" aria-label="${escapeHTML(cartItemName(item))} miqdori">
                        <button type="button" data-action="quantity" data-cart-key="${Number(item.cartKey)}" data-delta="-1" aria-label="Bittaga kamaytirish">−</button>
                        <span>${item.qty}</span>
                        <button type="button" data-action="quantity" data-cart-key="${Number(item.cartKey)}" data-delta="1" aria-label="Bittaga oshirish">+</button>
                    </div>
                </div>
                <button class="remove-item" type="button" data-action="remove" data-cart-key="${Number(item.cartKey)}" aria-label="${escapeHTML(cartItemName(item))}ni o'chirish">
                    <i class="fa-solid fa-trash-can" aria-hidden="true"></i>
                </button>
            </article>
        `).join("");
    }

    function addToCart(productId, variant = null, size = null) {
        const product = products.find(item => Number(item.id) === Number(productId));
        if (!product || product.sold) return;
        const variants = productVariants(product);
        const sizes = productSizes(product);
        const soldOutSizes = Array.isArray(product.sold_out_sizes)
            ? new Set(product.sold_out_sizes.map(value => String(value)))
            : new Set();
        const selection = variant
            ? variants.find(item => item.color === variant.color && item.image === variant.image)
            : null;
        const selected = selection || variants[0] || null;
        const color = selected ? selected.color : "";
        const image = selected ? selected.image : primaryProductImage(product);
        const requestedSize = sizes.includes(size) ? size : "";
        const selectedSize = requestedSize && !soldOutSizes.has(requestedSize)
            ? requestedSize
            : (sizes.find(candidate => !soldOutSizes.has(candidate)) || "");
        const inCart = cart.find(item =>
            Number(item.id) === Number(productId)
            && item.selectedColor === color
            && item.selectedSize === selectedSize
            && item.img === image
        );
        if (inCart) inCart.qty += 1;
        else cart.push({
            ...product,
            img: image,
            selectedColor: color,
            selectedSize,
            cartKey: nextCartKey++,
            qty: 1
        });
        updateCart();
    }

    function openPanel(panel) {
        if (activePanel && activePanel !== panel) closePanel();
        activePanel = panel;
        overlay.hidden = false;
        panel.setAttribute("aria-hidden", "false");
        document.body.classList.add("modal-open");
    }

    function closePanel() {
        if (!activePanel) return;
        activePanel.setAttribute("aria-hidden", "true");
        activePanel = null;
        overlay.hidden = true;
        document.body.classList.remove("modal-open");
    }

    function setGalleryImage(index) {
        if (!galleryImages.length) return;
        galleryIndex = (index + galleryImages.length) % galleryImages.length;
        quickViewImage.classList.remove("variant-image-changing");
        void quickViewImage.offsetWidth;
        quickViewImage.src = imageUrl(galleryImages[galleryIndex]);
        quickViewImage.classList.add("variant-image-changing");
        galleryThumbnails.querySelectorAll("[data-gallery-index]").forEach((button, buttonIndex) => {
            const active = buttonIndex === galleryIndex;
            button.classList.toggle("is-selected", active);
            button.setAttribute("aria-current", String(active));
        });
    }

    function renderRecommendations(product) {
        const categorySources = {
            Pijamalar: ["Parfyumeriya", "Ich kiyim"],
            Penuar: ["Parfyumeriya", "Ich kiyim"],
            "Ko'ylaklar": ["Bijuteriya", "Parfyumeriya"],
            Pastel: ["Pijamalar", "To'plamlar"],
            Bijuteriya: ["Ko'ylaklar", "Pijamalar", "To'plamlar"],
            Parfyumeriya: ["Ko'ylaklar", "Pijamalar", "To'plamlar"],
            "Ich kiyim": ["Ko'ylaklar", "Pijamalar", "To'plamlar"],
            "To'plamlar": ["Ko'ylaklar", "Pijamalar", "To'plamlar"]
        };
        const sourceCategories = categorySources[product.category]
            || ["Ko'ylaklar", "Pijamalar", "To'plamlar"];

        const suggestions = products.filter(item =>
            sourceCategories.includes(item.category)
            && !item.sold
            && Number(item.id) !== Number(product.id)
        );
        for (let index = suggestions.length - 1; index > 0; index -= 1) {
            const swapIndex = Math.floor(Math.random() * (index + 1));
            [suggestions[index], suggestions[swapIndex]] = [suggestions[swapIndex], suggestions[index]];
        }
        const chosen = suggestions.slice(0, 4);
        recommendations.hidden = false;
        recommendationsList.innerHTML = [
            ...chosen.map(item => `
                <button class="recommendation-card" type="button" data-recommended-product="${item.id}"
                    aria-label="${escapeHTML(item.name)} mahsulotini ochish">
                    <img src="${escapeHTML(imageUrl(primaryProductImage(item)))}" alt="" loading="lazy">
                    <span>${escapeHTML(item.name)}<strong>${escapeHTML(formatPrice(item.price))}</strong></span>
                </button>
            `),
            ...(!chosen.length ? [`
                <p class="recommendation-empty">Hozircha mos mahsulot topilmadi.</p>
            `] : [])
        ].join("");
    }

    function showQuickView(productId) {
        const product = products.find(item => Number(item.id) === Number(productId));
        if (!product) return;
        incrementProductViews(product.id);
        const quickViewViews = document.getElementById("quick-view-views");
        if (quickViewViews) quickViewViews.textContent = `👁 ${getProductViews(product.id)}`;
        quickViewProductId = product.id;
        activeVariants = productVariants(product);
        selectedVariant = activeVariants[0] || null;
        activeSizes = productSizes(product);
        const soldOutSizes = Array.isArray(product.sold_out_sizes)
            ? new Set(product.sold_out_sizes.map(size => String(size)))
            : new Set();
        selectedSize = activeSizes.find(size => !soldOutSizes.has(size)) || "";
        const primaryImage = primaryProductImage(product);
        const productImages = Array.isArray(product.images) ? product.images : [];
        galleryImages = [
            primaryImage,
            ...productImages.filter(image => image !== primaryImage)
        ].filter((image, index, list) => image && list.indexOf(image) === index);
        galleryIndex = 0;
        quickViewImage.src = imageUrl(galleryImages[0] || primaryImage);
        quickViewImage.alt = product.name;
        galleryThumbnails.hidden = galleryImages.length <= 1;
        galleryThumbnails.innerHTML = galleryImages.map((image, index) => `
            <button type="button" class="gallery-thumbnail${index === 0 ? " is-selected" : ""}"
                data-gallery-index="${index}" aria-current="${index === 0}">
                <img src="${escapeHTML(imageUrl(image))}" alt="${escapeHTML(product.name)} — ${index + 1}-rasm">
            </button>
        `).join("");
        quickViewCategory.textContent = product.category;
        quickViewTitle.textContent = product.name;
        quickViewPrice.textContent = formatPrice(product.price);
        const hasDiscount = Number(product.oldPrice) > Number(product.price);
        quickViewOldPrice.hidden = !hasDiscount;
        quickViewOldPrice.textContent = hasDiscount ? formatPrice(product.oldPrice) : "";
        quickViewDescription.hidden = !product.description;
        quickViewDescription.textContent = product.description || "";
        quickViewColors.hidden = activeVariants.length === 0;
        quickViewColors.innerHTML = activeVariants.length
            ? `<p class="color-options-title">Rangni tanlang:</p><div class="variant-thumbnail-list">${activeVariants.map((variant, index) => `
                <button class="variant-thumbnail${index === 0 ? " is-selected" : ""}" type="button"
                    data-variant-index="${index}" aria-pressed="${index === 0}">
                    <img src="${escapeHTML(imageUrl(variant.image))}" alt="" loading="lazy">
                    <span>${escapeHTML(variant.color)}</span>
                </button>
            `).join("")}</div>`
            : "";
        quickViewSizes.hidden = activeSizes.length === 0;
        quickViewSizes.innerHTML = activeSizes.length
            ? `<p class="color-options-title">O'lchamni tanlang:</p><div class="size-option-list">${activeSizes.map((size, index) => `
                <button class="size-option${size === selectedSize ? " is-selected" : ""}${soldOutSizes.has(size) ? " is-sold-out" : ""}" type="button"
                    data-size-index="${index}" aria-pressed="${size === selectedSize}"
                    ${soldOutSizes.has(size) ? 'disabled aria-label="Tugagan o‘lcham"' : ""}>${escapeHTML(size)}</button>
            `).join("")}</div>`
            : "";
        quickViewAdd.textContent = product.sold ? "Shunga o'xshashini so'rash" : "Savatga qo'shish";
        quickViewAdd.classList.toggle("similar-request-button", Boolean(product.sold));
        renderRecommendations(product);
        openPanel(quickView);
    }

    categoryList.addEventListener("click", event => {
        const button = event.target.closest("[data-category]");
        if (!button) return;
        activeCategory = button.dataset.category;
        activePage = 1;
        wishlistCount.textContent = wishlist.size;
        renderCategories();
        renderProducts();
    });

    pagination.addEventListener("click", event => {
        const button = event.target.closest("[data-page]");
        if (!button || button.disabled) return;
        const nextPage = Number(button.dataset.page);
        if (!Number.isInteger(nextPage) || nextPage === activePage) return;
        activePage = nextPage;
        renderProducts();
        const catalogTop = catalog.getBoundingClientRect().top + window.scrollY;
        const headerHeight = document.querySelector(".site-header").offsetHeight;
        window.scrollTo({ top: catalogTop - headerHeight, behavior: "smooth" });
    });

    grid.addEventListener("click", event => {
        const button = event.target.closest("[data-action]");
        if (!button) return;
        if (button.dataset.action === "wishlist") {
            const id = String(button.dataset.id);
            if (wishlist.has(id)) wishlist.delete(id);
            else wishlist.add(id);
            localStorage.setItem("qodirovs-wishlist", JSON.stringify([...wishlist]));
            wishlistCount.textContent = wishlist.size;
            renderProducts();
            return;
        }
        if (button.dataset.action === "add") {
            const product = products.find(item => Number(item.id) === Number(button.dataset.id));
            if (!product) return;
            const variants = productVariants(product);
            if (variants.length > 1 || productSizes(product).length) showQuickView(product.id);
            else addToCart(product.id, variants[0] || null);
        }
        if (button.dataset.action === "quick-view") showQuickView(button.dataset.id);
    });

    recommendationsList.addEventListener("click", event => {
        const button = event.target.closest("[data-recommended-product]");
        if (button) showQuickView(button.dataset.recommendedProduct);
    });

    quickViewColors.addEventListener("click", event => {
        const button = event.target.closest("[data-variant-index]");
        if (!button) return;
        const index = Number(button.dataset.variantIndex);
        if (!Number.isInteger(index) || !activeVariants[index]) return;
        selectedVariant = activeVariants[index];
        quickViewImage.classList.remove("variant-image-changing");
        void quickViewImage.offsetWidth;
        quickViewImage.classList.add("variant-image-changing");
        quickViewImage.src = imageUrl(selectedVariant.image);
        galleryIndex = -1;
        galleryThumbnails.querySelectorAll("[data-gallery-index]").forEach(option => {
            option.classList.remove("is-selected");
            option.setAttribute("aria-current", "false");
        });
        const product = products.find(item => Number(item.id) === Number(quickViewProductId));
        quickViewImage.alt = product
            ? `${product.name} — ${selectedVariant.color}`
            : selectedVariant.color;
        quickViewColors.querySelectorAll("[data-variant-index]").forEach(option => {
            const isSelected = Number(option.dataset.variantIndex) === index;
            option.classList.toggle("is-selected", isSelected);
            option.setAttribute("aria-pressed", String(isSelected));
        });
    });

    quickViewSizes.addEventListener("click", event => {
        const button = event.target.closest("[data-size-index]");
        if (!button || button.disabled) return;
        const index = Number(button.dataset.sizeIndex);
        if (!Number.isInteger(index) || !activeSizes[index]) return;
        selectedSize = activeSizes[index];
        quickViewSizes.querySelectorAll("[data-size-index]").forEach(option => {
            const isSelected = Number(option.dataset.sizeIndex) === index;
            option.classList.toggle("is-selected", isSelected);
            option.setAttribute("aria-pressed", String(isSelected));
        });
    });

    galleryThumbnails.addEventListener("click", event => {
        const button = event.target.closest("[data-gallery-index]");
        if (button) setGalleryImage(Number(button.dataset.galleryIndex));
    });
    galleryPrev.addEventListener("click", () => setGalleryImage(galleryIndex - 1));
    galleryNext.addEventListener("click", () => setGalleryImage(galleryIndex + 1));
    let galleryTouchX = 0;
    quickViewImage.addEventListener("touchstart", event => {
        galleryTouchX = event.changedTouches[0].clientX;
    }, { passive: true });
    quickViewImage.addEventListener("touchend", event => {
        const delta = event.changedTouches[0].clientX - galleryTouchX;
        if (Math.abs(delta) > 45) setGalleryImage(galleryIndex + (delta < 0 ? 1 : -1));
    }, { passive: true });

    cartItems.addEventListener("click", event => {
        const button = event.target.closest("[data-action]");
        if (!button) return;
        const cartKey = Number(button.dataset.cartKey);
        const item = cart.find(entry => entry.cartKey === cartKey);
        if (button.dataset.action === "remove") {
            const index = cart.findIndex(entry => entry.cartKey === cartKey);
            if (index !== -1) cart.splice(index, 1);
        } else if (button.dataset.action === "quantity" && item) {
            item.qty += Number(button.dataset.delta);
            if (item.qty <= 0) cart.splice(cart.indexOf(item), 1);
        }
        updateCart();
    });

    searchInput.addEventListener("input", () => {
        activePage = 1;
        renderProducts();
    });
    sortSelect.addEventListener("change", () => {
        activePage = 1;
        renderProducts();
    });
    openWishlistButton.addEventListener("click", () => {
        wishlistOnly = !wishlistOnly;
        openWishlistButton.classList.toggle("is-active", wishlistOnly);
        openWishlistButton.setAttribute("aria-pressed", String(wishlistOnly));
        activePage = 1;
        renderProducts();
    });
    document.getElementById("open-cart-btn").addEventListener("click", () => openPanel(cartPanel));
    stickyCart.addEventListener("click", () => openPanel(cartPanel));
    document.getElementById("close-cart-btn").addEventListener("click", closePanel);
    document.getElementById("close-quick-view-btn").addEventListener("click", closePanel);
    overlay.addEventListener("click", closePanel);
    document.addEventListener("keydown", event => {
        if (event.key === "Escape") closePanel();
    });
    quickViewAdd.addEventListener("click", () => {
        const product = products.find(item => Number(item.id) === Number(quickViewProductId));
        if (product && product.sold) {
            const details = [];
            if (selectedVariant) details.push(`Rangi: ${selectedVariant.color}`);
            if (selectedSize) details.push(`O'lcham: ${selectedSize}`);
            const selection = details.length ? ` [${details.join(", ")}]` : "";
            const message = `Assalomu alaykum! "${product.name}${selection}" mahsulotiga o'xshashini buyurtma qilmoqchiman.`;
            window.location.href = `https://t.me/Sabriya_31?text=${encodeURIComponent(message)}`;
            return;
        }
        addToCart(quickViewProductId, selectedVariant, selectedSize);
        closePanel();
    });

    quickViewShare.addEventListener("click", async () => {
        const product = products.find(item => Number(item.id) === Number(quickViewProductId));
        if (!product) return;
        const url = `${window.location.origin}${window.location.pathname}?id=${encodeURIComponent(product.id)}`;
        const shareData = { title: product.name, text: product.name, url };
        if (navigator.share) {
            try {
                await navigator.share(shareData);
                return;
            } catch (error) {
                if (error && error.name === "AbortError") return;
            }
        }
        try {
            await navigator.clipboard.writeText(url);
        } catch (error) {
            const textarea = document.createElement("textarea");
            textarea.value = url;
            document.body.appendChild(textarea);
            textarea.select();
            document.execCommand("copy");
            textarea.remove();
        }
        shareToast.textContent = "Havola nusxalandi!";
        shareToast.hidden = false;
        window.clearTimeout(shareToast._timer);
        shareToast._timer = window.setTimeout(() => { shareToast.hidden = true; }, 2600);
    });

    checkoutForm.querySelectorAll('input[name="delivery-method"]').forEach(input => {
        input.addEventListener("change", updateCheckoutMethod);
    });
    updateCheckoutMethod();

    checkoutForm.addEventListener("submit", event => {
        event.preventDefault();
        if (!cart.length) {
            window.alert("Savatingiz bo'sh.");
            return;
        }
        const selectedMethod = checkoutForm.querySelector('input[name="delivery-method"]:checked');
        const method = selectedMethod ? deliveryMethods[selectedMethod.value] : null;
        if (!method) {
            window.alert("Olish / Yetkazib berish usulini tanlang.");
            return;
        }
        const name = document.getElementById("c-name").value.trim();
        const phone = document.getElementById("c-phone").value.trim();
        const address = method.requiresAddress ? checkoutAddress.value.trim() : method.address;
        const lines = [
            "YANGI BUYURTMA",
            "",
            `Ism: ${name}`,
            `Telefon: ${phone}`,
            `Usul: ${method.label}`,
            `To'lov sharti: ${method.payment}`,
            `Manzil: ${address}`,
            "",
            "Mahsulotlar:"
        ];
        cart.forEach((item, index) => {
            lines.push(`${index + 1}. ${cartItemName(item)} (${item.qty} dona) — ${formatPrice(item.price * item.qty)}`);
        });
        lines.push("", `Jami: ${formatPrice(cartAmount())}`, "", "Qodirov's Handmade");
        if (typeof ym === 'function') { ym(114752808, 'reachGoal', 'order'); }
        window.location.href = `https://t.me/Sabriya_31?text=${encodeURIComponent(lines.join("\n"))}`;
    });

    renderCategories();
    renderProducts();
    updateCart();
    const urlParams = new URLSearchParams(window.location.search);
    const sharedProductId = urlParams.get("id") || urlParams.get("product");
    if (sharedProductId) showQuickView(sharedProductId);
})();
