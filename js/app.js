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
    const saleBanner = document.getElementById("sale-banner");
    const saleCountdown = document.getElementById("sale-countdown");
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
    const quickViewTelegram = document.getElementById("quick-view-telegram");
    const quickViewShare = document.getElementById("quick-view-share");
    const galleryThumbnails = document.getElementById("quick-view-gallery-thumbnails");
    const galleryPrev = document.getElementById("quick-gallery-prev");
    const galleryNext = document.getElementById("quick-gallery-next");
    const shareToast = document.getElementById("share-toast");
    const recommendations = document.getElementById("product-recommendations");
    const recommendationsList = document.getElementById("recommendations-list");
    const deliveryReminder = document.getElementById("delivery-reminder");
    const storiesViewer = document.getElementById("stories-viewer");
    const storiesTitle = document.getElementById("stories-title");
    const storiesTrack = document.getElementById("stories-track");
    const storyGroupLabels = {
        reviews: "⭐ Otzyvlar",
        customers: "📦 Mijozlarimiz",
        sales: "🔥 Aksiyalar"
    };
    const cart = [];
    const ITEMS_PER_PAGE = 50;
    function isNewProduct(product) {
        if (!product || !product.created_at) return false;
        const createdDate = new Date(product.created_at).getTime();
        if (isNaN(createdDate)) return false;
        const fourteenDaysMs = 14 * 24 * 60 * 60 * 1000;
        return (Date.now() - createdDate) <= fourteenDaysMs;
    }
    function isSaleProduct(product) {
        const price = Number(product.price);
        const oldPrice = Number(product.oldPrice);
        return (price >= 50000 && price <= 60000) || oldPrice > price;
    }

    function updateSaleCountdown() {
        const tashkentNow = new Date(Date.now() + 5 * 60 * 60 * 1000);
        const secondsIntoDay = (
            tashkentNow.getUTCHours() * 3600
            + tashkentNow.getUTCMinutes() * 60
            + tashkentNow.getUTCSeconds()
        );
        const remaining = 24 * 3600 - secondsIntoDay;
        const hours = String(Math.floor(remaining / 3600)).padStart(2, "0");
        const minutes = String(Math.floor((remaining % 3600) / 60)).padStart(2, "0");
        const seconds = String(remaining % 60).padStart(2, "0");
        saleCountdown.textContent = `${hours}:${minutes}:${seconds}`;
    }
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
    let saleOnly = false;
    let galleryImages = [];
    let galleryIndex = 0;
    let wishlist = new Set();
    try {
        wishlist = new Set(JSON.parse(localStorage.getItem("qodirovs-wishlist") || "[]").map(String));
    } catch (_) {
        wishlist = new Set();
    }

    let productViews = {};
    let sharedQuizResults = [];
    function getQuizPercentage(item) {
        const percentage = Number(item.percentage);
        if (Number.isFinite(percentage)) return percentage;
        const total = Number(item.total);
        return total > 0 ? Math.round((Number(item.score || 0) / total) * 100) : 0;
    }

    function isNewerQuizResult(candidate, current) {
        const candPct = getQuizPercentage(candidate);
        const currPct = getQuizPercentage(current);
        const candScore = Number(candidate.score || 0);
        const currScore = Number(current.score || 0);
        if (candPct > currPct) return true;
        if (candPct < currPct) return false;
        if (candScore > currScore) return true;
        if (candScore < currScore) return false;
        const candidateDate = Date.parse(candidate.date || "");
        const currentDate = Date.parse(current.date || "");
        if (Number.isFinite(candidateDate) && Number.isFinite(currentDate)) {
            return candidateDate >= currentDate;
        }
        return false;
    }

    function compareQuizResults(a, b) {
        return getQuizPercentage(b) - getQuizPercentage(a)
            || Number(b.score || 0) - Number(a.score || 0)
            || (Date.parse(b.date || "") || 0) - (Date.parse(a.date || "") || 0);
    }

    function mergeSharedQuizResults(results) {
        const latestByPlayer = new Map();
        [...sharedQuizResults, ...results].forEach(item => {
            if (!item || item.id === undefined || item.id === null) return;
            const key = String(item.id);
            const current = latestByPlayer.get(key);
            if (!current || isNewerQuizResult(item, current)) latestByPlayer.set(key, item);
        });
        sharedQuizResults = [...latestByPlayer.values()];
    }

    try {
        const savedViews = JSON.parse(localStorage.getItem("qodirovs-product-views") || "{}");
        if (savedViews && typeof savedViews === "object" && !Array.isArray(savedViews)) {
            productViews = savedViews;
        }
    } catch (error) {
        console.warn("Mahsulot ko'rishlarining lokal nusxasi o'qilmadi.", error);
    }

    function syncRemoteViews() {
        const statsUrl = (window.location.hostname === "localhost" || window.location.hostname === "127.0.0.1")
            ? 'https://raw.githubusercontent.com/ibrohim2395/qodirovs-handmade/main/stats.json'
            : '/api/track';
        fetch(statsUrl)
            .then(response => {
                if (!response.ok) throw new Error(`Statistika API ${response.status} qaytardi.`);
                return response.json();
            })
            .then(data => {
                const views = data && data.stats ? data.stats.views : (data && data.views ? data.views : null);
                if (views && typeof views === 'object') {
                    // Сервердаги ягона кўришлар сони устун туради (localStorage'ни сервердаги билан тўлиқ янгилаймиз)
                    productViews = {};
                    Object.keys(views).forEach(id => {
                        productViews[String(id)] = Number(views[id]) || 0;
                    });
                    localStorage.setItem("qodirovs-product-views", JSON.stringify(productViews));

                    if (typeof renderProducts === 'function') {
                        renderProducts();
                    }
                    if (typeof quickViewProductId !== 'undefined' && quickViewProductId) {
                        const quickViewViews = document.getElementById("quick-view-views");
                        if (quickViewViews) quickViewViews.textContent = `👁 ${getProductViews(quickViewProductId)}`;
                    }
                }
                if (data && Array.isArray(data.quiz)) {
                    mergeSharedQuizResults(data.quiz);
                    localStorage.setItem("qodirovs_quiz_leaderboard", JSON.stringify(data.quiz));
                }
            })
            .catch(() => {
                // Захира (GitHub raw) агар /api/track вақтинча ишламаса
                if (!statsUrl.includes('raw.githubusercontent.com')) {
                    fetch('https://raw.githubusercontent.com/ibrohim2395/qodirovs-handmade/main/stats.json?_=' + Date.now())
                        .then(r => r.ok ? r.json() : null)
                        .then(data => {
                            if (data && data.views && typeof data.views === 'object') {
                                productViews = {};
                                Object.keys(data.views).forEach(id => {
                                    productViews[String(id)] = Number(data.views[id]) || 0;
                                });
                                localStorage.setItem("qodirovs-product-views", JSON.stringify(productViews));
                                if (typeof renderProducts === 'function') renderProducts();
                            }
                        }).catch(() => {});
                }
            });
    }

    syncRemoteViews();

    /* --- LIVE VISITOR LOG LOGIC --- */
    const getVisitorId = () => {
        let id = localStorage.getItem("qodirovs_visitor_id");
        if (!id) {
            id = "Mehmon #" + Math.floor(100000 + Math.random() * 900000);
            localStorage.setItem("qodirovs_visitor_id", id);
        }
        return id;
    };

    const getVisitCount = () => {
        let visits = parseInt(localStorage.getItem("qodirovs_visit_count") || "0", 10);
        if (!sessionStorage.getItem("qodirovs_session_counted")) {
            visits += 1;
            localStorage.setItem("qodirovs_visit_count", String(visits));
            sessionStorage.setItem("qodirovs_session_counted", "true");
        }
        return visits;
    };

    const getScreenSize = () => {
        if (window.screen && window.screen.width && window.screen.height) {
            const dpr = window.devicePixelRatio || 1;
            const width = Math.round(window.screen.width * dpr);
            const height = Math.round(window.screen.height * dpr);
            return `${width}x${height}`;
        }
        return "";
    };

    const getNetworkType = () => {
        if (navigator.connection && navigator.connection.type) {
            const connType = navigator.connection.type.toLowerCase();
            if (connType === 'wifi' || connType === 'ethernet') {
                return 'Wi-Fi';
            } else if (connType === 'cellular') {
                return 'Mobil internet';
            }
        }
        return "";
    };

    // Get device info with high-entropy model from Client Hints
    const cleanModelName = (model) => {
        if (!model) return model;
        // Remove Build/... suffix (e.g., "Redmi 13C Build/AP3A.240905.015.A2" -> "Redmi 13C")
        let cleaned = model.replace(/\s+Build\/[^\s]+/, '').trim();
        // Remove trailing parenthetical info (e.g., "Redmi 13C (some info)" -> "Redmi 13C")
        cleaned = cleaned.replace(/\s+\([^)]+\)$/, '').trim();
        return cleaned;
    };

    const getDeviceInfoAsync = async () => {
        const ua = navigator.userAgent;

        let browserName = "Browser";
        if (/firefox/i.test(ua)) browserName = "Firefox";
        else if (/edg/i.test(ua)) browserName = "Edge";
        else if (/chrome/i.test(ua)) browserName = "Chrome";
        else if (/safari/i.test(ua)) browserName = "Safari";
        else if (/telegram/i.test(ua)) browserName = "Telegram";

        // High Entropy Client Hints (if available) - await for model
        let rawModel = null;
        if (navigator.userAgentData && typeof navigator.userAgentData.getHighEntropyValues === 'function') {
            try {
                const uaHints = await navigator.userAgentData.getHighEntropyValues(['model', 'platformVersion']);
                if (uaHints.model && uaHints.model !== "K" && uaHints.model.trim() !== "") {
                    rawModel = uaHints.model;
                    // Save to localStorage for future requests
                    localStorage.setItem("qodirovs_device_model", rawModel);
                }
            } catch (e) {
                console.warn("getHighEntropyValues failed:", e);
            }
        }

        // Fallback: parse model from userAgent if high-entropy not available
        if (!rawModel) {
            const uaMatch = ua.match(/Android\s+([^\s;]+);?\s+([^;)]+)/);
            if (uaMatch) {
                rawModel = uaMatch[2] ? uaMatch[2].trim() : "Android";
            }
        }

        // iOS / Safari model detection using screen dimensions + devicePixelRatio
        if (/iphone/i.test(ua) && !rawModel) {
            const dpr = window.devicePixelRatio || 1;
            const height = window.screen.height * dpr;
            if (height === 812 || (height === 844 && dpr === 3)) rawModel = "iPhone X/XS/11Pro";
            else if (height === 844) rawModel = "iPhone 12/13/14";
            else if (height === 926) rawModel = "iPhone 12/13/14 Pro Max";
            else if (height >= 852) rawModel = "iPhone 14/15/16 Pro";
        }

        // Clean model name (remove Build/... suffix, etc.)
        if (rawModel) {
            rawModel = cleanModelName(rawModel);
            if (rawModel === "K" || rawModel.trim() === "") rawModel = "Android Telefon";
            if (rawModel.includes("SM-S711B")) rawModel = "Samsung Galaxy S23 FE";
            if (rawModel.includes("2602BPC18G") || rawModel.includes("2601BPC18G")) rawModel = "POCO X8 Pro Max";
            if (rawModel.includes("23124RA7EO")) rawModel = "Xiaomi Redmi Note 13 4G";
            if (rawModel.includes("SM-A546B")) rawModel = "Samsung Galaxy A54 5G";
            if (rawModel.includes("SM-A556B")) rawModel = "Samsung Galaxy A55 5G";
            if (rawModel.includes("SM-A357BDS")) rawModel = "Samsung Galaxy A35 5G";
            if (rawModel.includes("SM-A336B")) rawModel = "Samsung Galaxy A33 5G";
            if (rawModel.includes("SM-A156B")) rawModel = "Samsung Galaxy A15";
            if (rawModel.includes("SM-A165F")) rawModel = "Samsung Galaxy A16";
            if (rawModel.includes("SM-A057F")) rawModel = "Samsung Galaxy A05s";
            if (rawModel.includes("SM-A175F")) rawModel = "Samsung Galaxy A17";
            if (rawModel.includes("SM-A135F")) rawModel = "Samsung Galaxy A13";
            if (rawModel.includes("520dpi")) rawModel = "Android Telefon";
        }

        if (rawModel) {
            const formattedModel = `${rawModel} • ${browserName}`;
            return { device: formattedModel, model: rawModel };
        }

        if (/windows/i.test(ua)) {
            let winVer = "Windows 10";
            if (/windows nt 10\.0/i.test(ua)) {
                const buildMatch = ua.match(/windows nt 10\.0;\s*(?:win64;\s*x64|wow64)?.*?build\/(\d+)/i);
                if (buildMatch && parseInt(buildMatch[1], 10) >= 22000) {
                    winVer = "Windows 11";
                } else if (!ua.includes("build") && window.matchMedia && window.matchMedia('(min-resolution: 2dppx)').matches) {
                    winVer = "Windows 11";
                }
            }
            return { device: `${winVer} • ${browserName}`, model: winVer };
        }
        if (/iphone/i.test(ua)) {
            let iphoneModel = "iPhone";
            if (window.screen.height === 812) iphoneModel = "iPhone X/XS/11Pro";
            else if (window.screen.height === 844) iphoneModel = "iPhone 12/13/14";
            else if (window.screen.height === 926) iphoneModel = "iPhone 12/13/14 Pro Max";
            else if (window.screen.height >= 852) iphoneModel = "iPhone 14/15/16 Pro";
            return { device: `${iphoneModel} • ${browserName}`, model: iphoneModel };
        }
        if (/ipad/i.test(ua)) return { device: `iPad • ${browserName}`, model: "iPad" };
        if (/android/i.test(ua)) return { device: `Android Telefon • ${browserName}`, model: "Android Telefon" };
        if (/macintosh|mac os x/i.test(ua)) return { device: `Mac • ${browserName}`, model: "Mac" };
        if (/linux/i.test(ua)) return { device: `Linux • ${browserName}`, model: "Linux" };
        return { device: `Android Telefon • ${browserName}`, model: "Android Telefon" };
    };

    const getDeviceType = async () => {
        const deviceInfo = await getDeviceInfoAsync();
        return deviceInfo;
    };

    const visitorId = getVisitorId();

    const getSource = () => {
        // 0. Standalone / PWA tekshiruvi (eng yuqori ustuvorlik)
        const isStandalone = window.matchMedia('(display-mode: standalone)').matches
            || window.navigator.standalone === true
            || document.referrer.includes('android-app://');
        if (isStandalone) {
            return "Ilova (PWA)";
        }

        // Agar ushbu sessiyada avval manba aniqlangan bo'lsa, uni saqlab qolamiz
        const savedSource = sessionStorage.getItem("qodirovs_traffic_source");
        if (savedSource === "Telegram" || savedSource === "Instagram Target" || savedSource === "Ulashilgan link") {
            return savedSource;
        }

        const ref = (document.referrer || "").toLowerCase();
        const search = window.location.search || "";
        const urlParams = new URLSearchParams(search);
        const ua = (navigator.userAgent || "").toLowerCase();

        // 1. Instagram Target (fbclid, ?ref=ig, utm_source=instagram)
        const isInstagramTarget = (
            urlParams.has("fbclid")
            || urlParams.get("ref") === "ig"
            || /[\?&](ref=ig|fbclid|utm_source=instagram)/i.test(search)
            || ref.includes("instagram")
            || ua.includes("instagram")
        );
        if (isInstagramTarget) {
            sessionStorage.setItem("qodirovs_traffic_source", "Instagram Target");
            return "Instagram Target";
        }

        // 2. Ulashilgan link (?ref=share, ?shared=, utm_source=share)
        const isSharedLink = (
            urlParams.get("ref") === "share"
            || urlParams.has("shared")
            || /[\?&](ref=share|utm_source=share)/i.test(search)
        );
        if (isSharedLink) {
            sessionStorage.setItem("qodirovs_traffic_source", "Ulashilgan link");
            return "Ulashilgan link";
        }

        // 3. Telegram tekshiruvi (WebviewProxy, WebApp platform, UA, URL params yoki referrer, tgWebAppData)
        const isTelegram = (
            typeof window.TelegramWebviewProxy !== "undefined"
            || Boolean(window.Telegram?.WebApp?.platform)
            || Boolean(window.TelegramWebviewProxy)
            || ua.includes("telegram")
            || urlParams.get("ref") === "tg"
            || urlParams.get("utm_source") === "telegram"
            || /[\?&](ref=tg|utm_source=telegram|tgWebAppData)/i.test(search)
            || window.location.hash.includes("tgWebAppData")
            || ref.includes("t.me")
            || ref.includes("telegram")
        );
        if (isTelegram) {
            sessionStorage.setItem("qodirovs_traffic_source", "Telegram");
            return "Telegram";
        }

        if (savedSource) return savedSource;

        // 4. Google / Qidiruv (google, yandex)
        if (
            ref.includes("google")
            || ref.includes("yandex")
            || urlParams.get("utm_source") === "google"
            || urlParams.get("utm_source") === "yandex"
        ) {
            sessionStorage.setItem("qodirovs_traffic_source", "Google / Qidiruv");
            return "Google / Qidiruv";
        }

        // 5. To'g'ridan-to'g'ri yoki Boshqa
        if (!ref) return "To'g'ridan-to'g'ri";
        return "Boshqa";
    };

    async function trackAction(action, detail = "") {
        if (window.location.hostname === "localhost" || window.location.hostname === "127.0.0.1") {
            console.log("Localhost: tracking skipped", {action, detail});
            return;
        }

        // Bot detection in JS
        const ua = navigator.userAgent.toLowerCase();
        const bots = ['bot', 'crawler', 'spider', 'headless', 'lighthouse', 'vercel', 'yandex', 'googlebot', 'telegrambot', 'pingdom', 'uptime'];
        if (bots.some(b => ua.includes(b)) || navigator.webdriver) {
            return;
        }

        const deviceInfo = await getDeviceType();

        const eventData = {
            type: 'live_log',
            visitorId: visitorId,
            visitCount: getVisitCount(),
            screen: getScreenSize(),
            net: getNetworkType(),
            device: deviceInfo.device,
            model: deviceInfo.model,
            action: action,
            detail: detail,
            source: getSource(),
            path: window.location.pathname + window.location.search
        };

        sendStatsEvent(eventData);
    }

    const ANALYTICS_ACTION_TITLES = {
        add_to_cart: "Savatga qo'shdi",
        order_submit: "Buyurtma berdi",
        share_product: "Ulashdi",
        quiz_complete: "Viktorina yakunlandi",
        pwa_install: "Ilova o'rnatildi"
    };

    function trackAnalyticsEvent(eventName, details = {}) {
        const actionTitle = ANALYTICS_ACTION_TITLES[eventName] || eventName;
        const detailStr = typeof details === "string"
            ? details
            : (details?.name || (details?.score !== undefined ? `${details.score}/${details.total} (${details.percentage}%)` : "") || JSON.stringify(details));

        // 1) /api/track orqali Admin Panel jonli tarixiga yozish
        try {
            trackAction(actionTitle, detailStr);
        } catch (err) {
            console.warn("trackAction xatosi:", err);
        }

        // 2) Yandex Metrica reachGoal
        try {
            if (typeof window.ym === "function") {
                const ymPayload = typeof details === "object" ? details : { detail: detailStr };
                window.ym(114752808, "reachGoal", eventName, ymPayload);
            }
        } catch (err) {
            console.warn("Yandex Metrica reachGoal xatosi:", err);
        }

        // 3) Microsoft Clarity
        try {
            if (typeof window.clarity === "function") {
                window.clarity("set", "last_action", eventName);
                window.clarity("event", eventName);
            }
        } catch (err) {
            console.warn("Microsoft Clarity xatosi:", err);
        }
    }
    window.trackAnalyticsEvent = trackAnalyticsEvent;

    // Initial session track
    window.addEventListener("DOMContentLoaded", () => {
        if (!sessionStorage.getItem("qodirovs_session_logged")) {
            trackAction("Saytga kirdi");
            sessionStorage.setItem("qodirovs_session_logged", "true");
        }
    });

    // Track category change
    function onCategoryChange(cat) {
        trackAction("Kategoriya tanladi", cat);
    }
    /* --- END LIVE LOGIC --- */

    function sendStatsEvent(eventData) {
        try {
            fetch('/api/track', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(eventData),
                keepalive: true
            })
            .then(response => response.ok ? response.json() : null)
            .then(data => {
        if (data && eventData.type === 'quiz') {
            if (data.views) {
                Object.assign(productViews, data.views);
                localStorage.setItem("qodirovs-product-views", JSON.stringify(productViews));
            }
            if (data.quiz) {
                mergeSharedQuizResults(data.quiz);
                localStorage.setItem("qodirovs_quiz_leaderboard", JSON.stringify(data.quiz));
            }
        }
            })
            .catch(() => {});
        } catch (e) {}
    }


    function getProductViews(productId) {
        const idStr = String(productId);
        const count = Number(productViews[idStr]);
        if (!Number.isFinite(count) || count < 0) {
            return 0;
        }
        return count;
    }





    function incrementProductViews(productId) {
        const idStr = String(productId);
        const currentViews = getProductViews(idStr);
        productViews[idStr] = currentViews + 1;
        localStorage.setItem("qodirovs-product-views", JSON.stringify(productViews));
        
        // 1 та сессияда 1 товар учун 1 мартагина серверга view юбориш (Vercel лимитини тежаш)
        let sessionViewed = [];
        try {
            sessionViewed = JSON.parse(sessionStorage.getItem("qodirovs_session_viewed") || "[]");
        } catch (_) {
            sessionViewed = [];
        }
        
        if (!sessionViewed.includes(idStr)) {
            sessionViewed.push(idStr);
            try {
                sessionStorage.setItem("qodirovs_session_viewed", JSON.stringify(sessionViewed));
            } catch (_) {}
            
            if (window.location.hostname !== "localhost" && window.location.hostname !== "127.0.0.1") {
                const product = products.find(item => String(item.id) === idStr);
                sendStatsEvent({
                    type: 'view',
                    id: productId,
                    product_title: product ? product.name : ''
                });
            }
        }
        
        if (typeof renderProducts === "function") {
            renderProducts();
        }
    }

    const formatPrice = amount => `${Number(amount || 0).toLocaleString("uz-UZ")} so'm`;
    const imageUrl = value => {
        if (!value) return "";
        let str = String(value);
        if (str.startsWith("/")) str = str.substring(1);
        if (str.startsWith("tovarlar/") || str.startsWith("img/")) {
            return encodeURI("./" + str);
        }
        return encodeURI(str);
    };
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
        categoryList.innerHTML = CATEGORIES.map(category => {
          if (category.toLowerCase() === 'originals') return '';
          return `
            <button type="button" class="category-chip${activeCategory === category && !saleOnly ? " is-active" : ""}"
                data-category="${escapeHTML(category)}" aria-pressed="${activeCategory === category && !saleOnly}">
                ${escapeHTML(category)}
            </button>
          `;
        }).join("") + `
            <button type="button" class="category-chip sale-category-chip${saleOnly ? " is-active" : ""}"
                data-category="__sale__" aria-pressed="${saleOnly}">🔥 Aksiya</button>
        `;
    }

    function activateSaleFilter() {
        activeCategory = CATEGORIES[0] || "Barchasi";
        saleOnly = true;
        wishlistOnly = false;
        searchInput.value = "";
        openWishlistButton.classList.remove("is-active");
        openWishlistButton.setAttribute("aria-pressed", "false");
        activePage = 1;
        renderCategories();
        renderProducts();
        const catalogTop = catalog.getBoundingClientRect().top + window.scrollY;
        const headerHeight = document.querySelector(".site-header").offsetHeight;
        window.scrollTo({top: catalogTop - headerHeight, behavior: "smooth"});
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

    function normalizeSearchText(text) {
        if (!text) return "";
        return String(text)
            .toLowerCase()
            .replace(/[‘’ʻʼ`]/g, "'");
    }

    function renderProducts() {
        const query = normalizeSearchText(searchInput.value.trim());
        let filtered = products.filter(product => {
            const matchesCategory = activeCategory === CATEGORIES[0] || product.category === activeCategory;
            const matchesSearch = !query || normalizeSearchText(`${product.name} ${product.category}`).includes(query);
            const matchesWishlist = !wishlistOnly || wishlist.has(String(product.id));
            const matchesSale = !saleOnly || isSaleProduct(product);
            return matchesCategory && matchesSearch && matchesWishlist && matchesSale;
        });
        const sort = sortSelect.value;
        filtered = [...filtered].sort((a, b) => {
            if (sort === "price-asc") return Number(a.price) - Number(b.price);
            if (sort === "price-desc") return Number(b.price) - Number(a.price);
            const timeA = a.created_at ? new Date(a.created_at).getTime() : 0;
            const timeB = b.created_at ? new Date(b.created_at).getTime() : 0;
            if (timeA !== timeB) {
                return timeB - timeA;
            }
            return Number(b.id) - Number(a.id);
        });

        if (!filtered.length) {
            grid.innerHTML = `<div class="empty-state"><svg width="40" height="40" viewBox="0 0 24 24" fill="none" stroke="#e8cfd4" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="3" width="18" height="18" rx="2" /><path d="M9 3v18"/><path d="M15 3v18"/><path d="M3 9h18"/><path d="M3 15h18"/></svg>Bu kategoriyada mahsulot topilmadi.</div>`;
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
                                loading="lazy" decoding="async" onerror="this.onerror=null;this.src='https://placehold.co/480x600/f6f1ef/a34f5f?text=Rasm+yo%27q'">
                        </button>
                        <span style="position: absolute; bottom: 8px; left: 8px; background: rgba(0,0,0,0.65); color: #fff; font-size: 11px; font-weight: 600; padding: 3px 8px; border-radius: 10px; z-index: 2;">👁 ${getProductViews(product.id)}</span>
                        ${hasDiscount ? `<span class="sale-badge">-${discount}%</span>` : ""}
                        ${product.top ? `<span class="top-badge">🔥 Top</span>` : (isNewProduct(product) ? `<span class="new-badge">Yangi</span>` : "")}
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
                                    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#fff" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><line x1="12" y1="5" x2="12" y2="19"/><line x1="5" y1="12" x2="19" y2="12"/></svg>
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
            cartItems.innerHTML = `<div class="cart-empty"><div><svg width="32" height="32" viewBox="0 0 24 24" fill="none" stroke="#e8cfd4" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M21.3 6.3V7a2 2 0 0 1-2 2H9a2 2 0 0 1-2-2V6.3A2 2 0 0 1 8.5 4.7a5.5 5.5 0 0 1 7 0 2 2 0 0 1 1.8 1.6ZM9 10V6.5a7.5 7.5 0 0 1 6 0V10a3 3 0 0 0-3 3v2h-2v-2a3 3 0 0 0-3-3Z"/></svg><p>Savatingiz hozircha bo'sh.</p></div></div>`;
            return;
        }

        cartItems.innerHTML = cart.map(item => `
            <article class="cart-item">
                <img class="cart-item-image" src="${escapeHTML(imageUrl(item.img))}" alt="" loading="lazy" decoding="async">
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
                    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#b8aaad" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 6h18"/><path d="M19 6v14c0 1-1 2-2 2H7c-1 0-2-1-2-2V6"/><path d="M8 6V4c0-1 1-2 2-2h4c1 0 2 1 2 2v2"/></svg>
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
        trackAnalyticsEvent("add_to_cart", {
            id: product.id,
            name: product.name,
            price: product.price,
            variant: color || null,
            size: selectedSize || null
        });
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
        quickViewImage.style.display = "";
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
                    <img src="${escapeHTML(imageUrl(primaryProductImage(item)))}" alt="" loading="lazy" decoding="async">
                    <span>${escapeHTML(item.name)}<strong>${escapeHTML(formatPrice(item.price))}</strong></span>
                </button>
            `),
            ...(!chosen.length ? [`
                <p class="recommendation-empty">Hozircha mos mahsulot topilmadi.</p>
            `] : [])
        ].join("");
    }

    function showQuickView(productIdOrName) {
        let product = products.find(item => String(item.id) === String(productIdOrName));
        if (!product) {
            // Fallback: search by name (for links from history log)
            const searchName = String(productIdOrName).toLowerCase().trim();
            product = products.find(item => item.name.toLowerCase().trim() === searchName);
        }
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
        
        let gallerySet = new Set();
        if (primaryImage) gallerySet.add(primaryImage);
        productImages.forEach(img => gallerySet.add(img));
        galleryImages = Array.from(gallerySet);
        if (primaryImage && galleryImages.indexOf(primaryImage) !== 0) {
            galleryImages.splice(galleryImages.indexOf(primaryImage), 1);
            galleryImages.unshift(primaryImage);
        }
        galleryIndex = 0;
        trackAction("Mahsulotni ko'rdi", product.name);
        quickViewImage.style.display = "";
        quickViewImage.src = imageUrl(galleryImages[0] || primaryImage);
        quickViewImage.alt = product.name;
        galleryThumbnails.hidden = galleryImages.length <= 1;
        galleryThumbnails.innerHTML = galleryImages.map((image, index) => `
            <button type="button" class="gallery-thumbnail${index === 0 ? " is-selected" : ""}"
                data-gallery-index="${index}" aria-current="${index === 0}">
                <img src="${escapeHTML(imageUrl(image))}" alt="${escapeHTML(product.name)} — ${index + 1}-rasm" loading="lazy" decoding="async">
            </button>
        `).join("");
        quickViewCategory.textContent = product.category;
        quickViewTitle.textContent = product.name;
        quickViewPrice.textContent = formatPrice(product.price);
        const telegramMessage = `Assalomu alaykum! Saytdagi "${product.name}" (${formatPrice(product.price)}) bo'yicha ma'lumot olmoqchi edim, razmer/ranglari bormi?`;
        quickViewTelegram.href = `https://t.me/Sabriya_31?text=${encodeURIComponent(telegramMessage)}`;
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
                    <img src="${escapeHTML(imageUrl(variant.image))}" alt="" loading="lazy" decoding="async">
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
        if (button.dataset.category === "__sale__") {
            activateSaleFilter();
            return;
        }
        activeCategory = button.dataset.category;
        saleOnly = false;
        activePage = 1;
        wishlistCount.textContent = wishlist.size;
        renderCategories();
        renderProducts();
    });
    saleBanner.addEventListener("click", activateSaleFilter);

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
        quickViewImage.style.display = "";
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

        let searchTimeout;
        searchInput.addEventListener("input", () => {
            clearTimeout(searchTimeout);
            searchTimeout = setTimeout(() => {
                const q = searchInput.value.trim();
                if (q.length >= 2) {
                    trackAnalyticsEvent('search_query', { query: q });
                }
            }, 1500);
        });

    sortSelect.addEventListener("change", () => {
        activePage = 1;
        renderProducts();
    });
    openWishlistButton.addEventListener("click", () => {
        wishlistOnly = !wishlistOnly;
        saleOnly = false;
        openWishlistButton.classList.toggle("is-active", wishlistOnly);
        openWishlistButton.setAttribute("aria-pressed", String(wishlistOnly));
        renderCategories();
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
        trackAnalyticsEvent("share_product", { id: product.id, name: product.name });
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
        trackAnalyticsEvent("order_submit", {
            name: name,
            phone: phone,
            address: address,
            total: cartAmount(),
            itemsCount: cart.length,
            delivery: method.label
        });
        window.location.href = `https://t.me/Sabriya_31?text=${encodeURIComponent(lines.join("\n"))}`;
    });

    async function loadCustomerReviews() {
        const reviewsList = document.getElementById("customer-reviews");
        const reviewsEmpty = document.getElementById("reviews-empty");
        try {
            const response = await fetch("/reviews.json", {cache: "no-store"});
            if (!response.ok) throw new Error(`reviews.json HTTP ${response.status}`);
            const reviews = await response.json();
            if (!Array.isArray(reviews)) throw new Error("reviews.json ro'yxat emas.");
            reviewsList.innerHTML = reviews.map(review => `
                <article class="review-card">
                    <div class="review-card-header">
                        <span class="review-avatar-ring">
                            <img class="review-avatar" src="${escapeHTML(imageUrl(review.image))}"
                                alt="${escapeHTML(review.name)}" loading="lazy" decoding="async">
                        </span>
                        <span class="review-customer">
                            <strong>${escapeHTML(review.name)}</strong>
                            <span>${escapeHTML(review.city)}</span>
                        </span>
                    </div>
                    <div class="review-stars" aria-label="5 yulduz">⭐⭐⭐⭐⭐</div>
                    <p class="review-text">${escapeHTML(review.text)}</p>
                </article>
            `).join("");
            reviewsEmpty.hidden = reviews.length > 0;
        } catch (error) {
            console.warn("Xaridorlar fikrlarini yuklab bo'lmadi.", error);
        }
    }

    let currentStories = [];
    let currentStoryIndex = 0;
    let storiesScrollTimeout = null;

    function openStories(group) {
        const storyHighlights = document.querySelector(".story-highlights");
        if (storyHighlights && storyHighlights.hidden) {
            return;
        }
        const label = storyGroupLabels[group];
        if (!label) return;
        const stories = Array.isArray(window.REVIEW_STORIES)
            ? window.REVIEW_STORIES.filter(story => story && story.group === group)
            : [];
        currentStories = stories;
        currentStoryIndex = 0;
        storiesTitle.textContent = label;
        renderStoriesTrack(label);
        showStorySlide(0);
        updateProgressBar();
        storiesViewer.hidden = false;
        document.body.classList.add("modal-open");
        startStoryTimer();
    }

    function renderStoriesTrack(label) {
        if (currentStories.length === 0) {
            storiesTrack.innerHTML = '<div class="stories-empty">Hozircha bu bo\'limda story yo\'q.</div>';
            return;
        }
        storiesTrack.innerHTML = currentStories.map((story, index) => `
            <article class="story-slide${index === 0 ? " is-active" : ""}" data-story-index="${index}">
                <img src="${escapeHTML(imageUrl(story.image))}" alt="${escapeHTML(label || '')}"
                    loading="lazy" decoding="async">
            </article>
        `).join("");
    }

    function showStorySlide(index) {
        if (!currentStories.length) return;
        currentStoryIndex = Math.max(0, Math.min(index, currentStories.length - 1));
        const slides = storiesTrack.querySelectorAll(".story-slide");
        slides.forEach((slide, idx) => {
            slide.classList.toggle("is-active", idx === currentStoryIndex);
        });
        updateProgressBar();
    }

    function updateProgressBar() {
        const progressBar = document.getElementById("stories-progress-bar");
        if (!progressBar) return;
        if (currentStories.length === 0) {
            progressBar.hidden = true;
            return;
        }
        progressBar.hidden = false;
        progressBar.innerHTML = currentStories.map((_, index) => {
            let stateClass = "";
            if (index < currentStoryIndex) stateClass = " is-completed";
            else if (index === currentStoryIndex) stateClass = " is-active";
            return `
                <div class="stories-progress-segment">
                    <div class="stories-progress-fill${stateClass}"></div>
                </div>
            `;
        }).join("");
    }

    function startStoryTimer() {
        if (storiesScrollTimeout) {
            clearTimeout(storiesScrollTimeout);
            storiesScrollTimeout = null;
        }
        if (currentStories.length === 0) return;
        storiesScrollTimeout = setTimeout(() => {
            if (currentStoryIndex < currentStories.length - 1) {
                goToNextStory();
            } else {
                closeStories();
            }
        }, 5000);
    }

    function goToNextStory() {
        if (currentStoryIndex < currentStories.length - 1) {
            showStorySlide(currentStoryIndex + 1);
            startStoryTimer();
        } else {
            closeStories();
        }
    }

    function goToPrevStory() {
        if (currentStoryIndex > 0) {
            showStorySlide(currentStoryIndex - 1);
            startStoryTimer();
        }
    }

    function closeStories() {
        if (storiesViewer.hidden) return;
        if (storiesScrollTimeout) {
            clearTimeout(storiesScrollTimeout);
            storiesScrollTimeout = null;
        }
        storiesViewer.hidden = true;
        document.body.classList.remove("modal-open");
    }

    const tapPrev = document.getElementById("stories-tap-prev");
    const tapNext = document.getElementById("stories-tap-next");
    if (tapPrev) {
        tapPrev.addEventListener("click", (e) => {
            e.stopPropagation();
            goToPrevStory();
        });
    }
    if (tapNext) {
        tapNext.addEventListener("click", (e) => {
            e.stopPropagation();
            goToNextStory();
        });
    }

    const navPrev = document.getElementById("stories-nav-prev");
    const navNext = document.getElementById("stories-nav-next");
    if (navPrev) {
        navPrev.addEventListener("click", (e) => {
            e.preventDefault();
            e.stopPropagation();
            goToPrevStory();
        });
    }
    if (navNext) {
        navNext.addEventListener("click", (e) => {
            e.preventDefault();
            e.stopPropagation();
            goToNextStory();
        });
    }

    document.querySelectorAll("[data-story-group]").forEach(button => {
        button.addEventListener("click", () => openStories(button.dataset.storyGroup));
    });
    storiesViewer.querySelectorAll("[data-close-stories]").forEach(button => {
        button.addEventListener("click", closeStories);
    });
    document.addEventListener("keydown", event => {
        if (storiesViewer && !storiesViewer.hidden) {
            if (event.key === "Escape") closeStories();
            if (event.key === "ArrowLeft") goToPrevStory();
            if (event.key === "ArrowRight") goToNextStory();
        }
    });

    renderCategories();
    renderProducts();
    updateSaleCountdown();
    window.setInterval(updateSaleCountdown, 1000);
    const reviewsSection = document.getElementById("reviews-section");
        if (reviewsSection && !reviewsSection.hidden) {
        loadCustomerReviews();
    }
    updateCart();
    const urlParams = new URLSearchParams(window.location.search);
    const sharedProductId = urlParams.get("id") || urlParams.get("product");
    if (sharedProductId) showQuickView(sharedProductId);

    const openQuizBtn = document.getElementById("open-quiz-btn");
    const closeQuizBtn = document.getElementById("close-quiz-btn");
    const quizPanel = document.getElementById("quiz-panel");
    const quizContent = document.getElementById("quiz-content");
    let quizCategory = "islomiy";
    let quizDataCache = null;
    let quizDataPromise = null;
    let quizPlayerName = localStorage.getItem("qodirovs_quiz_name") || "";
    let quizPlayerId = visitorId;

    const openTopReytingBtn = document.getElementById("open-top-reyting-btn");
    if (openTopReytingBtn && quizPanel) {
        openTopReytingBtn.addEventListener("click", () => {
            renderTopReytingView();
            openPanel(quizPanel);
        });
    }

    if (closeQuizBtn) {
        closeQuizBtn.addEventListener("click", closePanel);
    }

    async function openQuiz() {
        if (!quizPanel) return;
        openPanel(quizPanel);
        const quizContentEl = document.getElementById("quiz-content");
        if (!quizContentEl) return;
        try {
            await loadQuizQuestions();
                // Always show mode selection, even if data loading fails gracefully
            renderQuizModes();
        } catch (error) {
          console.error("Viktorina savollari yuklanmadi.", error);
              quizContentEl.innerHTML = `
                <div style="text-align: center; padding: 20px;">
                    <p class="quiz-error">Savollarni yuklab bo'lmadi.</p>
                    <button id="retry-quiz-load-btn" class="quiz-secondary-button" style="margin-top: 10px; padding: 8px 16px; background: var(--brand-rose); color: #fff; border: 0; border-radius: 8px; cursor: pointer;">Qayta urinish</button>
                </div>`;
          const retryBtn = document.getElementById("retry-quiz-load-btn");
          if (retryBtn) retryBtn.addEventListener("click", openQuiz);
        }
    }

    if (openQuizBtn && quizPanel) {
        openQuizBtn.addEventListener("click", openQuiz);
    }

    function getLocalTopReytingList() {
        try {
            const list = JSON.parse(localStorage.getItem("qodirovs_quiz_leaderboard") || "[]");
            return Array.isArray(list) ? list : [];
        } catch (_) {
            return [];
        }
    }

    function getTopReytingList() {
        const latestByPlayer = new Map();
        [...sharedQuizResults, ...getLocalTopReytingList()].forEach(item => {
            if (!item || item.id === undefined || item.id === null) return;
            const playerId = String(item.id);
            const current = latestByPlayer.get(playerId);
            if (!current || isNewerQuizResult(item, current)) {
                latestByPlayer.set(playerId, item);
            }
        });
        return [...latestByPlayer.values()];
    }

    function saveQuizResultToLeaderboard(name, score, total, deviceLabel = "") {
        const percentage = Math.round((score / total) * 100);
        const entry = {
            id: quizPlayerId,
            name: name || "Mehmon",
            score: score,
            total: total,
            percentage: percentage,
            yonalish: quizCategory,
            date: new Date().toISOString(),
            device: deviceLabel || "",
            source: getSource()
        };
        const list = getLocalTopReytingList().filter(item => String(item.id) !== quizPlayerId);
        list.push(entry);
        list.sort(compareQuizResults);
        const retained = list.slice(0, 50);
        if (!retained.includes(entry)) retained.push(entry);
        localStorage.setItem("qodirovs_quiz_leaderboard", JSON.stringify(retained));
        return entry;
    }

    function getTopReytingRows() {
        const sorted = getTopReytingList().sort(compareQuizResults);
        const rows = sorted.slice(0, 10).map((item, index) => ({ item, rank: index + 1 }));
        const currentRank = sorted.findIndex(item => String(item.id) === quizPlayerId);
        if (currentRank >= 10) {
            rows.push({ item: sorted[currentRank], rank: currentRank + 1 });
        }
        return rows;
    }

    function renderTopReytingRows(padding) {
        return getTopReytingRows().map(({ item, rank }) => {
            const isCurrentPlayer = String(item.id) === quizPlayerId;
            return `
                <tr style="border-bottom: 1px solid #f0e6e2; background: ${isCurrentPlayer ? '#fff1cc' : 'transparent'};${isCurrentPlayer ? ' outline: 2px solid #e8b84b; outline-offset: -2px;' : ''}">
                    <td style="padding: ${padding}; font-weight: 700; color: ${rank === 1 ? '#d4af37' : (rank === 2 ? '#c0c0c0' : (rank === 3 ? '#cd7f32' : 'var(--brand-dark)'))};">#${rank}</td>
                    <td style="padding: ${padding}; font-weight: 600; color: var(--brand-dark);">${escapeHTML(item.name)}${isCurrentPlayer ? ' <span style="color: var(--brand-rose); font-size: 10px;">Joriy natija</span>' : ''}</td>
                    <td style="padding: ${padding}; font-size: 11px; color: #888; font-family: monospace;">${escapeHTML(item.id)}</td>
                    <td style="padding: ${padding}; font-size: 12px; color: var(--brand-dark);">${escapeHTML(item.yonalish || item.category || "—")}</td>
                    <td style="padding: ${padding}; font-weight: 700; color: var(--brand-rose);">${Number(item.score || 0)}/${Number(item.total || 0)}</td>
                    <td style="padding: ${padding}; font-weight: 600;">${getQuizPercentage(item)}%</td>
                </tr>
            `;
        }).join("");
    }

    function getPlayerRank(score, total) {
        const list = getTopReytingList();
        const sorted = [...list].sort(compareQuizResults);
        let rank = sorted.findIndex(item => String(item.id) === quizPlayerId);
        if (rank === -1) {
            return sorted.length + 1;
        }
        return rank + 1;
    }

    function renderTopReytingView() {
        if (!quizContent) return;
        const rowsHtml = renderTopReytingRows("10px 8px") || `
            <tr>
                <td colspan="6" style="padding: 20px; text-align: center; color: var(--muted);">Hozircha natijalar mavjud emas. Viktorinani boshlang!</td>
            </tr>
        `;

        quizContent.innerHTML = `
            <div style="text-align: center; padding: 15px 5px;">
                <h3 style="font-size: 20px; color: var(--brand-dark); margin-bottom: 12px;">🏆 Top-10 Reyting</h3>
                <div style="overflow-x: auto; margin-bottom: 16px;">
                    <table style="width: 100%; border-collapse: collapse; font-size: 13px; text-align: left;">
                        <thead>
                            <tr style="border-bottom: 2px solid var(--brand-rose); color: var(--brand-dark);">
                                <th style="padding: 8px;">O'rin</th>
                                <th style="padding: 8px;">Ism</th>
                                <th style="padding: 8px;">ID</th>
                                <th style="padding: 8px;">Yo'nalish</th>
                                <th style="padding: 8px;">Ball</th>
                                <th style="padding: 8px;">Foiz</th>
                            </tr>
                        </thead>
                        <tbody>
                            ${rowsHtml}
                        </tbody>
                    </table>
                </div>
                <button id="back-to-quiz-modes-btn" style="padding: 10px 20px; background: var(--brand-rose); color: #fff; border: 0; border-radius: 10px; font-weight: 700; cursor: pointer;">Viktorinaga qaytish</button>
            </div>
        `;

        document.getElementById("back-to-quiz-modes-btn").addEventListener("click", renderQuizModes);
    }


    function closeQuizModal() {
        closePanel();
    }

    function renderQuizModes() {
        if (!quizContent) return;
        const currentName = localStorage.getItem("qodirovs_quiz_name") || "";
        const hasSavedName = currentName.length > 0;
        quizContent.innerHTML = `
            <div style="text-align: center; padding: 20px 10px;">
                <h3 style="font-size: 20px; color: var(--brand-dark); margin-bottom: 8px;">🧠 Bilimingizni sinab ko'ring!</h3>
                
                <div style="margin-bottom: 16px; background: var(--brand-light); padding: 12px; border-radius: 10px; border: 1px solid var(--brand-rose);">
                    ${hasSavedName ? `
                        <div id="quiz-name-display-wrap" style="display: flex; align-items: center; justify-content: space-between; gap: 8px;">
                            <span style="font-size: 14px; font-weight: 700; color: var(--brand-dark);">👤 Ism: ${escapeHTML(currentName)}</span>
                            <button id="quiz-edit-name-btn" type="button" style="padding: 4px 10px; background: #fff; color: var(--brand-rose); border: 1px solid var(--brand-rose); border-radius: 6px; font-size: 12px; font-weight: 600; cursor: pointer;">✏️ O'zgartirish</button>
                        </div>
                        <div id="quiz-name-input-wrap" style="display: none; margin-top: 8px;">
                            <label for="quiz-name-input" style="display: block; font-size: 13px; font-weight: 700; color: var(--brand-dark); margin-bottom: 6px;">Ismingizni kiriting:</label>
                            <input type="text" id="quiz-name-input" value="${escapeHTML(currentName)}" placeholder="Ismingiz..." style="width: 100%; padding: 10px; border: 1px solid #ccc; border-radius: 8px; font-size: 14px; text-align: center; outline: none; box-sizing: border-box;">
                        </div>
                    ` : `
                        <div id="quiz-name-input-wrap">
                            <label for="quiz-name-input" style="display: block; font-size: 13px; font-weight: 700; color: var(--brand-dark); margin-bottom: 6px;">Ismingizni kiriting:</label>
                            <input type="text" id="quiz-name-input" value="" placeholder="Ismingiz..." style="width: 100%; padding: 10px; border: 1px solid #ccc; border-radius: 8px; font-size: 14px; text-align: center; outline: none; box-sizing: border-box;">
                        </div>
                    `}
                    <div id="quiz-name-error" style="color: #842029; font-size: 12px; margin-top: 6px; display: none;">Iltimos, avval ismingizni kiriting!</div>
                </div>

                <div style="margin-bottom: 16px;">
                    <p style="font-size: 13px; font-weight: 600; color: var(--brand-dark); margin-bottom: 8px;">Yo'nalish:</p>
                    <div style="display: flex; gap: 6px; justify-content: center; flex-wrap: wrap;">
                        <button class="quiz-cat-btn${quizCategory === 'islomiy' ? ' is-active' : ''}" data-cat="islomiy" style="padding: 8px 12px; background: ${quizCategory === 'islomiy' ? 'var(--brand-rose)' : 'var(--brand-light)'}; color: ${quizCategory === 'islomiy' ? '#fff' : 'var(--brand-dark)'}; border: 1px solid var(--brand-rose); border-radius: 8px; font-size: 13px; font-weight: 600; cursor: pointer;">🕌 Islomiy (1000)</button>
                        <button class="quiz-cat-btn${quizCategory === 'dunyoviy' ? ' is-active' : ''}" data-cat="dunyoviy" style="padding: 8px 12px; background: ${quizCategory === 'dunyoviy' ? 'var(--brand-rose)' : 'var(--brand-light)'}; color: ${quizCategory === 'dunyoviy' ? '#fff' : 'var(--brand-dark)'}; border: 1px solid var(--brand-rose); border-radius: 8px; font-size: 13px; font-weight: 600; cursor: pointer;">🌍 Dunyoviy (1000)</button>
                        <button class="quiz-cat-btn${quizCategory === 'aralash' ? ' is-active' : ''}" data-cat="aralash" style="padding: 8px 12px; background: ${quizCategory === 'aralash' ? 'var(--brand-rose)' : 'var(--brand-light)'}; color: ${quizCategory === 'aralash' ? '#fff' : 'var(--brand-dark)'}; border: 1px solid var(--brand-rose); border-radius: 8px; font-size: 13px; font-weight: 600; cursor: pointer;">🎲 Aralash (2000)</button>
                    </div>
                </div>

                <div style="margin-bottom: 20px;">
                    <p style="font-size: 13px; font-weight: 600; color: var(--brand-dark); margin-bottom: 8px;">Savollar soni:</p>
                    <div style="display: flex; gap: 8px; justify-content: center;">
                        <button class="quiz-mode-btn" data-count="10" style="padding: 10px 16px; background: var(--brand-light); color: var(--brand-dark); border: 1px solid var(--brand-rose); border-radius: 8px; font-weight: 700; cursor: pointer;">10 ta</button>
                        <button class="quiz-mode-btn" data-count="20" style="padding: 10px 16px; background: var(--brand-light); color: var(--brand-dark); border: 1px solid var(--brand-rose); border-radius: 8px; font-weight: 700; cursor: pointer;">20 ta</button>
                        <button class="quiz-mode-btn" data-count="50" style="padding: 10px 16px; background: var(--brand-light); color: var(--brand-dark); border: 1px solid var(--brand-rose); border-radius: 8px; font-weight: 700; cursor: pointer;">50 ta</button>
                    </div>
                </div>
            </div>
        `;
        const editBtn = document.getElementById("quiz-edit-name-btn");
        if (editBtn) {
            editBtn.addEventListener("click", () => {
                const displayWrap = document.getElementById("quiz-name-display-wrap");
                const inputWrap = document.getElementById("quiz-name-input-wrap");
                if (displayWrap) displayWrap.style.display = "none";
                if (inputWrap) {
                    inputWrap.style.display = "block";
                    const nameInput = document.getElementById("quiz-name-input");
                    if (nameInput) {
                        nameInput.focus();
                        nameInput.setSelectionRange(nameInput.value.length, nameInput.value.length);
                    }
                }
            });
        }

        quizContent.querySelectorAll(".quiz-cat-btn").forEach(btn => {
            btn.addEventListener("click", (e) => {
                quizCategory = e.currentTarget.getAttribute("data-cat");
                const nameInput = document.getElementById("quiz-name-input");
                if (nameInput && nameInput.offsetParent !== null) {
                    const val = nameInput.value.trim();
                    if (val) {
                        localStorage.setItem("qodirovs_quiz_name", val);
                    }
                }
                renderQuizModes();
            });
        });
        quizContent.querySelectorAll(".quiz-mode-btn").forEach(btn => {
            btn.addEventListener("click", (e) => {
                const nameInput = document.getElementById("quiz-name-input");
                const nameError = document.getElementById("quiz-name-error");
                const enteredName = nameInput && nameInput.offsetParent !== null ? nameInput.value.trim() : currentName;
                if (!enteredName) {
                    if (nameError) nameError.style.display = "block";
                    if (nameInput) nameInput.focus();
                    return;
                }
                localStorage.setItem("qodirovs_quiz_name", enteredName);
                const count = parseInt(e.currentTarget.getAttribute("data-count"), 10);
                startQuizGame(count);
            });
        });
    }

    async function loadQuizQuestions() {
        if (quizDataCache) return quizDataCache;
        // Use preloaded window.QUIZ_DATA from quiz.js if available
        if (window.QUIZ_DATA && Array.isArray(window.QUIZ_DATA) && window.QUIZ_DATA.length > 0) {
                // window.QUIZ_DATA is already a flat array of questions with category field
                quizDataCache = window.QUIZ_DATA;
            return quizDataCache;
        }
        if (!quizDataPromise) {
                quizDataPromise = fetch("./js/quiz_data.json")
                .then(response => {
                    if (!response.ok) throw new Error(`Savollar fayli ${response.status} javobini qaytardi.`);
                    return response.json();
                })
                .then(data => {
                    if (!Array.isArray(data)) throw new Error("Savollar fayli JSON massivi emas.");
                    quizDataCache = data;
                    return quizDataCache;
                });
        }
        try {
            return await quizDataPromise;
        } catch (error) {
            quizDataPromise = null;
            throw error;
        }
    }

    async function renderQuizResult(finalScore, totalCount) {
        const playerName = localStorage.getItem("qodirovs_quiz_name") || "Mehmon";
        const deviceType = await getDeviceType();
        const net = getNetworkType();
        const deviceLabel = net ? `${deviceType} • ${net}` : deviceType;
        const result = saveQuizResultToLeaderboard(playerName, finalScore, totalCount, deviceLabel);

        sendStatsEvent({
            type: 'quiz',
            id: quizPlayerId,
            name: playerName,
            score: finalScore,
            total: totalCount,
            mode: totalCount,
            yonalish: quizCategory,
            device: deviceLabel,
            source: getSource()
        });

        trackAnalyticsEvent("quiz_complete", {
            name: playerName,
            score: finalScore,
            total: totalCount,
            percentage: result.percentage,
            yonalish: quizCategory,
            device: deviceLabel
        });
        const rank = getPlayerRank(finalScore, totalCount);
        const percentage = Math.round((finalScore / totalCount) * 100);

        const rowsHtml = renderTopReytingRows("8px");

        quizContent.innerHTML = `
            <div style="text-align: center; padding: 15px 5px;">
                <h3 style="font-size: 20px; color: var(--brand-dark); margin-bottom: 6px;">🎉 Viktorina yakunlandi!</h3>
                <p style="font-size: 14px; margin-bottom: 6px; color: var(--ink);"><strong>${escapeHTML(playerName)}</strong>, siz <strong>${totalCount}</strong> ta savoldan <strong>${finalScore}</strong> ta to'g'ri javob topdingiz (${percentage}%).</p>
                <p style="font-size: 15px; font-weight: 700; color: var(--brand-rose); margin-bottom: 12px;">Sizning o'rningiz: #${rank}-o'rin</p>
                
                <div style="text-align: left; margin-bottom: 14px;">
                    <h4 style="font-size: 14px; color: var(--brand-dark); margin-bottom: 8px; text-align: center;">🏆 Top-10 Reyting</h4>
                    <div style="overflow-x: auto;">
                        <table style="width: 100%; border-collapse: collapse; font-size: 12px; text-align: left;">
                            <thead>
                                <tr style="border-bottom: 2px solid var(--brand-rose); color: var(--brand-dark);">
                                    <th style="padding: 6px;">O'rin</th>
                                    <th style="padding: 6px;">Ism</th>
                                    <th style="padding: 6px;">ID</th>
                                    <th style="padding: 6px;">Yo'nalish</th>
                                    <th style="padding: 6px;">Ball</th>
                                    <th style="padding: 6px;">Foiz</th>
                                </tr>
                            </thead>
                            <tbody>
                                ${rowsHtml}
                            </tbody>
                        </table>
                    </div>
                </div>

                <div style="display: flex; gap: 8px; justify-content: center;">
                    <button id="restart-quiz-btn" style="padding: 8px 14px; background: var(--brand-light); color: var(--brand-dark); border: 1px solid var(--brand-rose); border-radius: 8px; font-weight: 700; font-size: 13px; cursor: pointer;">Qaytadan boshlash</button>
                    <button id="close-quiz-result-btn" style="padding: 8px 14px; background: var(--brand-rose); color: #fff; border: 0; border-radius: 8px; font-weight: 700; font-size: 13px; cursor: pointer;">Yopish</button>
                </div>
            </div>
        `;
        document.getElementById("restart-quiz-btn").addEventListener("click", renderQuizModes);
        document.getElementById("close-quiz-result-btn").addEventListener("click", closeQuizModal);
    }

    function getUsedQuizIds() {
        let storedIds = [];
        try {
            storedIds = JSON.parse(localStorage.getItem("qodirovs_used_quiz_ids") || "[]");
        } catch (error) {
            console.warn("Viktorina savollari tarixi o'qilmadi; tarix yangidan boshlanadi.", error);
        }
        if (!Array.isArray(storedIds)) return new Set();
        const validIds = new Set(quizDataCache.map(question => String(question.id)));
        return new Set(storedIds.map(String).filter(id => validIds.has(id)));
    }

    function shuffleQuizQuestions(entries) {
        const shuffled = [...entries];
        for (let index = shuffled.length - 1; index > 0; index -= 1) {
            const swapIndex = Math.floor(Math.random() * (index + 1));
            [shuffled[index], shuffled[swapIndex]] = [shuffled[swapIndex], shuffled[index]];
        }
        return shuffled;
    }

    function startQuizGame(totalCount) {
        const allQuestions = quizDataCache;
        const categoryQuestions = quizCategory === "aralash"
            ? allQuestions
            : allQuestions.filter(question => question.category === quizCategory);
        let usedQuestionIds = getUsedQuizIds();
        let availableQuestions = categoryQuestions.filter(question => !usedQuestionIds.has(String(question.id)));
        if (!availableQuestions.length && categoryQuestions.length) {
            const categoryIds = new Set(categoryQuestions.map(question => String(question.id)));
            usedQuestionIds = new Set([...usedQuestionIds].filter(id => !categoryIds.has(id)));
            localStorage.setItem("qodirovs_used_quiz_ids", JSON.stringify([...usedQuestionIds]));
            availableQuestions = categoryQuestions;
        }
        const questions = shuffleQuizQuestions(availableQuestions).slice(0, totalCount);
        if (!questions.length) {
            quizContent.innerHTML = `<div style="text-align: center; padding: 20px;"><p>Savollar topilmadi.</p><button id="restart-quiz-btn" style="margin-top: 10px; padding: 8px 16px; background: var(--brand-rose); color: #fff; border: 0; border-radius: 8px; cursor: pointer;">Qaytadan</button></div>`;
            document.getElementById("restart-quiz-btn").addEventListener("click", renderQuizModes);
            return;
        }

        let currentIndex = 0;
        let score = 0;
        let answered = false;

        function renderQuestion() {
            if (currentIndex >= questions.length) {
                renderQuizResult(score, questions.length);
                return;
            }
            answered = false;
            const qObj = questions[currentIndex];
            const optionsHtml = qObj.options.map((opt, idx) => `
                <button class="quiz-option-btn" data-opt-index="${idx}" style="display: block; width: 100%; text-align: left; padding: 12px 14px; margin-bottom: 8px; background: var(--brand-light); color: var(--brand-dark); border: 1px solid var(--brand-rose); border-radius: 10px; font-size: 14px; font-weight: 500; cursor: pointer; transition: all 0.2s;">
                    ${escapeHTML(opt)}
                </button>
            `).join("");

            quizContent.innerHTML = `
                <div style="padding: 10px 5px;">
                    <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 12px; font-size: 13px; color: var(--muted);">
                        <span>Savol ${currentIndex + 1} / ${questions.length}</span>
                        <span>To'g'ri: ${score}</span>
                    </div>
                    <h4 style="font-size: 16px; color: var(--brand-dark); margin-bottom: 14px; line-height: 1.4;">${escapeHTML(qObj.q)}</h4>
                    <div class="quiz-options-list" style="margin-bottom: 14px;">
                        ${optionsHtml}
                    </div>
                    <div id="quiz-info-box" style="display: none; padding: 10px; background: #f6f1ef; border-radius: 8px; font-size: 13px; color: var(--brand-dark); margin-bottom: 14px; line-height: 1.4;"></div>
                    <button id="quiz-next-btn" style="display: none; width: 100%; padding: 12px; background: var(--brand-rose); color: #fff; border: 0; border-radius: 10px; font-weight: 700; cursor: pointer;">Keyingi savol →</button>
                </div>
            `;

            quizContent.querySelectorAll(".quiz-option-btn").forEach(btn => {
                btn.addEventListener("click", (e) => {
                    if (answered) return;
                    answered = true;
                    usedQuestionIds.add(String(qObj.id));
                    localStorage.setItem("qodirovs_used_quiz_ids", JSON.stringify([...usedQuestionIds]));
                    const selectedOpt = parseInt(e.currentTarget.getAttribute("data-opt-index"), 10);
                    const correctOpt = qObj.ans;

                    quizContent.querySelectorAll(".quiz-option-btn").forEach((b, idx) => {
                        b.disabled = true;
                        if (idx === correctOpt) {
                            b.style.background = "#d1e7dd";
                            b.style.borderColor = "#badbcc";
                            b.style.color = "#0f5132";
                        } else if (idx === selectedOpt) {
                            b.style.background = "#f8d7da";
                            b.style.borderColor = "#f5c2c7";
                            b.style.color = "#842029";
                        }
                    });

                    if (selectedOpt === correctOpt) {
                        score += 1;
                    }

                    if (qObj.info) {
                        const infoBox = document.getElementById("quiz-info-box");
                        infoBox.textContent = qObj.info;
                        infoBox.style.display = "block";
                    }

                    const nextBtn = document.getElementById("quiz-next-btn");
                    nextBtn.style.display = "block";
                    nextBtn.addEventListener("click", () => {
                        currentIndex += 1;
                        renderQuestion();
                    });
                });
            });
        }

        renderQuestion();
    }

    // Stats loading state management
    const statsLoadingEl = document.getElementById("stats-loading");
    const statsErrorEl = document.getElementById("stats-error");
    const statsContentEl = document.getElementById("stats-content");
    const retryStatsBtn = document.getElementById("retry-stats-btn");

    if (statsLoadingEl || statsErrorEl || statsContentEl || retryStatsBtn) {
        function showLoading() {
            if (statsLoadingEl) statsLoadingEl.style.display = "block";
            if (statsErrorEl) statsErrorEl.style.display = "none";
            if (statsContentEl) statsContentEl.style.display = "none";
        }

        function showError() {
            if (statsLoadingEl) statsLoadingEl.style.display = "none";
            if (statsErrorEl) statsErrorEl.style.display = "block";
        }

        function showContent() {
            if (statsLoadingEl) statsLoadingEl.style.display = "none";
            if (statsErrorEl) statsErrorEl.style.display = "none";
            if (statsContentEl) statsContentEl.style.display = "block";
        }

        function hideAll() {
            if (statsLoadingEl) statsLoadingEl.style.display = "none";
            if (statsErrorEl) statsErrorEl.style.display = "none";
            if (statsContentEl) statsContentEl.style.display = "none";
        }

        if (retryStatsBtn) {
            retryStatsBtn.addEventListener("click", () => {
                hideAll();
                showLoading();
                syncRemoteViews();
            });
        }

        // Initialize: show loading state initially
        showLoading();
    }

    window.startQuizGame = startQuizGame;
    window.renderQuizModes = renderQuizModes;
})();