      // Chặn xem source và DevTools (chỉ cản thao tác thông thường, không phải bảo mật).
      document.addEventListener(
        "keydown",
        (event) => {
          const mod = event.ctrlKey || event.metaKey;
          const code = event.code;

          const viewSource = mod && code === "KeyU";
          const devTools =
            code === "F12" ||
            (mod &&
              (event.shiftKey || event.altKey) &&
              ["KeyI", "KeyJ", "KeyC"].includes(code));

          if (viewSource || devTools) {
            event.preventDefault();
            event.stopPropagation();
          }
        },
        true,
      );

      // Chuột phải: vẫn cho dùng trong ô nhập để còn dán được.
      // document.addEventListener("contextmenu", (event) => {
      //   if (!event.target.closest("input, textarea")) event.preventDefault();
      // });

;
      // Giao diện mobile: chỉ thêm lớp hiển thị, không đụng tới dữ liệu.
      (() => {
        const $ = (s, r = document) => r.querySelector(s);
        const $$ = (s, r = document) => [...r.querySelectorAll(s)];
        const mobile = matchMedia("(max-width: 760px)");
        const el = (html) => {
          const t = document.createElement("template");
          t.innerHTML = html.trim();
          return t.content.firstChild;
        };

        // Thanh trên + menu trượt
        const bar = el(
          `<div class="m-bar"><button type="button" class="m-menu" aria-label="Mở menu" aria-expanded="false">☰</button><div class="m-bar-title">💰 Sổ thu chi</div><button type="button" class="m-add" data-feature="addTransaction" aria-label="Thêm giao dịch">+</button></div>`,
        );
        const backdrop = el(`<div class="m-backdrop"></div>`);
        $(".app").prepend(bar, backdrop);
        const setNav = (open) => {
          document.body.classList.toggle("m-nav-open", open);
          $(".m-menu").setAttribute("aria-expanded", open);
        };
        $(".m-menu").onclick = () => setNav(true);
        $(".m-add").onclick = () => window.openAddModal();
        backdrop.onclick = () => setNav(false);
        $(".sidebar").addEventListener("click", (e) => {
          if (e.target.closest("button:not(#currentAccountBtn)")) setNav(false);
        });
        document.addEventListener("keydown", (e) => {
          if (e.key === "Escape") setNav(false);
        });
        mobile.addEventListener("change", () => setNav(false));

        const badge = $("#adminNotificationBadge");
        const syncBadge = () =>
          bar.classList.toggle("has-unread", badge.style.display !== "none");
        new MutationObserver(syncBadge).observe(badge, { attributes: true });

        // Nút nhanh trên Dashboard
        const quick = el(
          `<div class="m-quick"><button type="button" class="primary-btn" data-feature="addTransaction">+ Giao dịch</button><button type="button" class="secondary-btn" data-feature="transfer">↔ Chuyển tiền</button><button type="button" class="secondary-btn" data-feature="roomRent">🏠 Tiền phòng</button></div>`,
        );
        $(".kpi-grid").append(quick);
        const [qAdd, qMove, qRoom] = quick.children;
        qAdd.onclick = () => window.openAddModal();
        qMove.onclick = () => window.openTransferModal();
        qRoom.onclick = () => {
          window.switchPage("roomRent");
          const table = $("#roomRentSummaryBody_room");
          for (
            let d = table.closest("details");
            d;
            d = d.parentElement.closest("details")
          )
            d.open = true;
          table
            .closest(".rr-subaccordion-content")
            .scrollIntoView({ block: "start" });
        };

        $(".kpi-grid").addEventListener("click", (e) => {
          const card = e.target.closest(".kpi");
          if (mobile.matches && card && card.dataset.feature !== "kpiBalance")
            card.classList.toggle("m-open");
        });

        const toggle = (title, box) => {
          title.classList.add("m-toggle");
          title.addEventListener("click", () => {
            if (mobile.matches) box.classList.toggle("m-open");
          });
        };
        const dateBox = $('[data-feature="dateFilter"]');
        toggle($(".panel-title", dateBox), dateBox);
        const sourceBox = $("#sourceList").parentElement;
        sourceBox.classList.add("m-source");
        toggle($(".panel-title", sourceBox), sourceBox);
        $$(
          "#settingsPage .settings-card:not(#adminAccountSettingsCard)",
        ).forEach((card) => {
          const title = $(":scope > .panel-title", card);
          if (title) {
            card.classList.add("m-fold");
            toggle(title, card);
          }
        });

        // Ghi khoảng ngày đang chọn ngay trên dòng thu gọn
        const dateLabel = $(".panel-subtitle", dateBox);
        const short = (v) => (v ? v.split("-").reverse().join("/") : "…");
        const syncDate = () => {
          const from = $("#dashboardFilterFrom").value,
            to = $("#dashboardFilterTo").value;
          const text = !mobile.matches
            ? "Áp dụng cho Tổng quan và Giao dịch"
            : from || to
              ? `${short(from)} – ${short(to)}`
              : "Tất cả thời gian";
          if (dateLabel.textContent !== text) dateLabel.textContent = text;
        };
        document.addEventListener("input", syncDate);
        document.addEventListener("change", syncDate);
        mobile.addEventListener("change", syncDate);

        // Chi theo nhóm: top 3 theo số tiền
        const list = $("#categoryList");
        const more = el(
          `<button type="button" class="secondary-btn m-more" hidden></button>`,
        );
        list.after(more);
        const syncCategories = () => {
          const rows = $$(".category-row", list);
          const value = (row) =>
            Number(
              $(".category-amount", row).textContent.replace(/[^\d]/g, ""),
            );
          [...rows]
            .sort((a, b) => value(b) - value(a))
            .forEach((row, i) => {
              row.style.order = mobile.matches ? i : "";
              row.classList.toggle("m-extra", i >= 3);
            });
          more.hidden = rows.length <= 3;
          more.textContent = list.classList.contains("m-all")
            ? "Thu gọn"
            : `Xem thêm (${rows.length - 3})`;
        };
        more.onclick = () => {
          list.classList.toggle("m-all");
          syncCategories();
        };
        new MutationObserver(() => {
          syncCategories();
          syncDate();
        }).observe(list, { childList: true });
        mobile.addEventListener("change", syncCategories);

        // Bộ lọc Transactions
        const filters = $("#transactionsPage .filters");
        $("#filterSearch").closest(".field").classList.add("m-search");
        const filterBtn = el(
          `<button type="button" class="secondary-btn m-filter-btn">⚙ Lọc</button>`,
        );
        $(".filter-grid", filters).append(filterBtn);
        filterBtn.onclick = () => filters.classList.toggle("m-open");
        filters.addEventListener("change", () => {
          const n = ["filterType", "filterCategory", "filterSource"].filter(
            (id) => $("#" + id).value !== "all",
          ).length;
          filterBtn.textContent = n ? `⚙ Lọc (${n})` : "⚙ Lọc";
        });

        // Bảng -> thẻ (hiển thị bằng CSS)
        const cards = (bodyId, type) => {
          const table = document.getElementById(bodyId).closest("table");
          table.parentElement.classList.add("m-cards", type);
          if (type !== "m-tx")
            table.addEventListener("click", (e) => {
              if (mobile.matches && !e.target.closest("button"))
                e.target
                  .closest("tbody tr, tfoot tr")
                  ?.classList.toggle("m-open");
            });
        };
        cards("transactionTableBody", "m-tx");
        cards("roomRentSummaryBody_room", "m-sum");
        cards("roomRentSummaryBody_kiot", "m-sum");
        cards("roomRentHistoryBody", "m-his");

        syncBadge();
        syncDate();
        syncCategories();
      })();

;
      // Đổi emoji thành icon nét đơn. Chỉ đổi phần hiển thị, không đổi dữ liệu.
      (() => {
        const P = {
          cash: '<rect x="2" y="6" width="20" height="12" rx="2"/><circle cx="12" cy="12" r="2.5"/><path d="M6 12h.01M18 12h.01"/>',
          bank: '<path d="M3 21h18M5 21v-9M9.5 21v-9M14.5 21v-9M19 21v-9M12 3 3 9h18z"/>',
          home: '<path d="M3 11 12 3l9 8M5 9.5V21h14V9.5M10 21v-6h4v6"/>',
          transfer: '<path d="M17 4l4 4-4 4M21 8H7M7 20l-4-4 4-4M3 16h14"/>',
          plus: '<path d="M12 5v14M5 12h14"/>',
          user: '<circle cx="12" cy="8" r="4"/><path d="M4 21c0-4 3.6-6 8-6s8 2 8 6"/>',
          users:
            '<circle cx="9" cy="8" r="4"/><path d="M2 21c0-4 3-6 7-6s7 2 7 6M16 4.5a4 4 0 0 1 0 7M22 21c0-3-1.5-4.8-4-5.6"/>',
          save: '<path d="M5 3h11l5 5v13H3V3zM7 3v6h8V3M7 21v-7h10v7"/>',
          bolt: '<path d="M13 2 4 14h7l-1 8 9-12h-7z"/>',
          drop: '<path d="M12 3s7 7.2 7 12a7 7 0 0 1-14 0c0-4.8 7-12 7-12z"/>',
          trash:
            '<path d="M4 7h16M9 7V4h6v3M6 7l1 14h10l1-14M10 11v6M14 11v6"/>',
          store:
            '<path d="M4 4h16l1 5a3 3 0 0 1-6 0 3 3 0 0 1-6 0 3 3 0 0 1-6 0zM5 12v9h14v-9M10 21v-5h4v5"/>',
          income: '<path d="M17 7 7 17M7 8v9h9"/>',
          expense: '<path d="M7 17 17 7M8 7h9v9"/>',
          edit: '<path d="M4 20h4L20 8l-4-4L4 16zM14 6l4 4"/>',
          wallet:
            '<path d="M19 7V4H5a2 2 0 0 0 0 4h16v12H5a2 2 0 0 1-2-2V6M17 14h.01"/>',
          gear: '<path d="M4 6h10M18 6h2M4 12h2M10 12h10M4 18h12M20 18h0"/><circle cx="16" cy="6" r="2"/><circle cx="8" cy="12" r="2"/><circle cx="18" cy="18" r="2"/>',
          moon: '<path d="M21 13A9 9 0 1 1 11 3a7 7 0 0 0 10 10z"/>',
          sun: '<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M2 12h2M20 12h2M5 5l1.5 1.5M17.5 17.5 19 19M5 19l1.5-1.5M17.5 6.5 19 5"/>',
          lock: '<rect x="4" y="11" width="16" height="10" rx="2"/><path d="M8 11V7a4 4 0 0 1 8 0v4"/>',
          key: '<circle cx="8" cy="15" r="5"/><path d="m12 11 9-9M17 6l3 3"/>',
          chart: '<path d="M4 20V11M10 20V4M16 20v-7M22 20H2"/>',
          card: '<rect x="2" y="5" width="20" height="14" rx="2"/><path d="M2 10h20M6 15h4"/>',
          bell: '<path d="M6 9a6 6 0 0 1 12 0c0 7 3 8 3 8H3s3-1 3-8M10 21h4"/>',
          check: '<path d="m4 12 5 5L20 6"/>',
          x: '<path d="M6 6l12 12M18 6 6 18"/>',
          info: '<circle cx="12" cy="12" r="9"/><path d="M12 11v6M12 7h.01"/>',
          warn: '<path d="M12 3 2 20h20zM12 10v4M12 17h.01"/>',
          calendar:
            '<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M3 10h18M8 3v4M16 3v4"/>',
          door: '<path d="M5 21V3h14v18M3 21h18M15 12h.01"/>',
          search: '<circle cx="11" cy="11" r="7"/><path d="m16 16 5 5"/>',
          calc: '<rect x="5" y="2" width="14" height="20" rx="2"/><path d="M8 6h8M8 11h.01M12 11h.01M16 11h.01M8 15h.01M12 15h.01M16 15v3M8 18h.01M12 18h.01"/>',
          copy: '<rect x="8" y="8" width="13" height="13" rx="2"/><path d="M16 8V3H3v13h5"/>',
          book: '<path d="M4 5a2 2 0 0 1 2-2h14v18H6a2 2 0 0 1-2-2zM4 19a2 2 0 0 1 2-2h14"/>',
          crown: '<path d="m3 7 5 4 4-7 4 7 5-4-2 12H5z"/>',
          sliders: '<path d="M6 3v18M12 3v18M18 3v18M4 8h4M10 15h4M16 9h4"/>',
          download: '<path d="M12 3v12M7 10l5 5 5-5M4 21h16"/>',
          upload: '<path d="M12 16V4M7 9l5-5 5 5M4 21h16"/>',
          folder: '<path d="M3 6h6l2 3h10v11H3z"/>',
          undo: '<path d="M9 14 4 9l5-5M4 9h10a6 6 0 0 1 0 12h-3"/>',
          pause: '<path d="M8 5v14M16 5v14"/>',
          tag: '<path d="M3 12V3h9l9 9-9 9zM7.5 7.5h.01"/>',
          hide: '<path d="M3 3l18 18M10.6 6.1A10 10 0 0 1 22 12a18 18 0 0 1-3 3.6M6.6 7.6A17 17 0 0 0 2 12s3.5 6 10 6a10 10 0 0 0 4-.8M10 10a3 3 0 0 0 4 4"/>',
          repeat: '<path d="M17 2l4 4-4 4M3 11v-1a4 4 0 0 1 4-4h14M7 22l-4-4 4-4M21 13v1a4 4 0 0 1-4 4H3"/>',
          broom: '<path d="m14 10 7-7M8 9l7 7-3 5c-4 0-8-3-9-8z"/>',
        };
        const E = {
          "💵": "cash",
          "🏦": "bank",
          "🏠": "home",
          "↔": "transfer",
          "＋": "plus",
          "➕": "plus",
          "👤": "user",
          "👥": "users",
          "💾": "save",
          "⚡": "bolt",
          "💧": "drop",
          "🗑": "trash",
          "🏪": "store",
          "🟢": "income",
          "🔴": "expense",
          "✏": "edit",
          "✎": "edit",
          "💰": "wallet",
          "⚙": "gear",
          "🌙": "moon",
          "☀": "sun",
          "🔐": "lock",
          "🔒": "lock",
          "🔑": "key",
          "📊": "chart",
          "💳": "card",
          "🔔": "bell",
          "✓": "check",
          "✅": "check",
          "✕": "x",
          "❌": "x",
          ℹ: "info",
          "⚠": "warn",
          "📅": "calendar",
          "🚪": "door",
          "🔎": "search",
          "🧮": "calc",
          "📋": "copy",
          "📚": "book",
          "👑": "crown",
          "🎛": "sliders",
          "⬇": "download",
          "⬆": "upload",
          "🗂": "folder",
          "🏷": "tag",
          "↩": "undo",
          "⏸": "pause",
          "🧹": "broom",
          "🙈": "hide",
          "🔁": "repeat",
          "👋": "",
        };
        const find = new RegExp(
          "(" + Object.keys(E).join("|") + ")\\uFE0F?",
          "gu",
        );
        const tint = { income: " green", expense: " red" };

        function swap(node) {
          const parent = node.parentElement;
          const text = node.nodeValue;
          if (!parent || parent.closest("script, style, textarea, ml-i, svg"))
            return;
          find.lastIndex = 0;
          if (!find.test(text)) return;
          // <option> không chứa được hình: chỉ bỏ emoji (khi option đã có value)
          if (parent.tagName === "OPTION") {
            if (parent.hasAttribute("value"))
              node.nodeValue = text.replace(find, "").trim();
            return;
          }
          const box = document.createElement("ml-i");
          text.split(find).forEach((part, i) => {
            if (i % 2 === 0) return box.append(part);
            const name = E[part];
            if (name)
              box.insertAdjacentHTML(
                "beforeend",
                `<svg class="ml-ic${tint[name] || ""}" viewBox="0 0 24 24" aria-hidden="true">${P[name]}</svg>`,
              );
          });
          node.replaceWith(box);
        }
        function scan(root) {
          if (root.nodeType === Node.TEXT_NODE) return swap(root);
          if (root.nodeType !== Node.ELEMENT_NODE) return;
          const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
          const nodes = [];
          while (walker.nextNode()) nodes.push(walker.currentNode);
          nodes.forEach(swap);
          [root, ...root.querySelectorAll("[placeholder]")].forEach((el) => {
            const value = el.getAttribute("placeholder");
            if (value && value.replace(find, "") !== value)
              el.setAttribute("placeholder", value.replace(find, "").trim());
          });
        }
        new MutationObserver((changes) => {
          changes.forEach((c) =>
            c.type === "characterData"
              ? swap(c.target)
              : c.addedNodes.forEach(scan),
          );
        }).observe(document.body, {
          childList: true,
          subtree: true,
          characterData: true,
        });
        scan(document.body);
      })();

;
// ===== GIAO DIỆN KIỂU iOS (chỉ phần hiển thị). Muốn bỏ: xoá từ đây đến hết khối. =====
(() => {
  const mobile = matchMedia("(max-width: 760px)");
  const bar = document.querySelector(".m-bar");
  if (!bar) return;

  // 1. Thanh tab kính ở đáy, dùng lại đúng các nút của thanh bên
  const tabs = [
    ["dashboard", "📊", "Tổng quan"],
    ["transactions", "💳", "Giao dịch"],
    ["roomRent", "🏠", "Tiền phòng"],
    ["notifications", "🔔", "Thông báo"],
    ["settings", "⚙️", "Cài đặt"],
  ];
  const nav = document.createElement("nav");
  nav.className = "ios-tabs";
  nav.innerHTML =
    '<span class="ios-pill"></span>' +
    tabs
      .map(([page, icon, label]) => `<button type="button" data-tab="${page}"><span>${icon}</span><small>${label}</small></button>`)
      .join("");
  document.querySelector(".app").append(nav);
  nav.addEventListener("click", (e) => {
    const button = e.target.closest("[data-tab]");
    if (!button) return;
    window.switchPage(button.dataset.tab);
    window.scrollTo({ top: 0 });
  });

  const syncTabs = () => {
    let count = 0;
    let index = -1;
    nav.querySelectorAll("[data-tab]").forEach((button) => {
      const source = document.querySelector(`.sidebar .nav-btn[data-page="${button.dataset.tab}"]`);
      const off = !source || source.classList.contains("feature-off") || source.style.display === "none";
      button.hidden = off;
      const active = document.getElementById(button.dataset.tab + "Page")?.classList.contains("active");
      button.classList.toggle("active", Boolean(active));
      if (off) return;
      if (active) index = count;
      count += 1;
    });
    // Chấm đỏ khi có thông báo chưa đọc, giống nút trong menu
    const badge = document.getElementById("adminNotificationBadge");
    nav.querySelector('[data-tab="notifications"]').classList.toggle("has-unread", badge.style.display !== "none");
    nav.style.setProperty("--count", count);
    nav.style.setProperty("--index", Math.max(index, 0));
    nav.classList.toggle("no-active", index < 0);
  };

  // 3. Tiêu đề lớn: cuộn qua thì thu vào thanh trên
  const small = document.createElement("div");
  small.className = "ios-small-title";
  bar.append(small);
  const syncTitle = () => {
    // Đang khóa nền cho popup thì scrollY = 0, giữ nguyên tiêu đề
    if (document.body.classList.contains("popup-open")) return;
    const title = document.querySelector(".page.active .page-title");
    const passed = Boolean(title?.offsetHeight) && title.getBoundingClientRect().bottom < bar.getBoundingClientRect().bottom;
    if (passed && small.dataset.text !== title.innerHTML) {
      small.dataset.text = title.innerHTML;
      small.innerHTML = title.innerHTML;
    }
    document.body.classList.toggle("ios-collapsed", passed);
    document.body.classList.toggle("ios-scrolled", window.scrollY > 4);
  };
  addEventListener("scroll", syncTitle, { passive: true });

  const watcher = new MutationObserver(() => {
    syncTabs();
    syncTitle();
  });
  document
    .querySelectorAll(".page, .sidebar .nav-btn")
    .forEach((el) => watcher.observe(el, { attributes: true, attributeFilter: ["class", "style"] }));
  watcher.observe(document.getElementById("adminNotificationBadge"), { attributes: true, attributeFilter: ["style"] });
  syncTabs();
  syncTitle();

  // 2. Vuốt phần đầu popup xuống để đóng
  document.querySelectorAll(".modal-backdrop:not(#appDialogBackdrop), .rr-room-modal-backdrop").forEach((backdrop) => {
    const sheet = backdrop.firstElementChild;
    let start = null;
    let distance = 0;
    const reset = () => {
      start = null;
      distance = 0;
      sheet.style.transition = "";
      sheet.style.transform = "";
    };
    sheet.addEventListener("touchstart", (e) => {
      const y = e.touches[0].clientY;
      if (!mobile.matches || e.target.closest("button, input, select, textarea")) return;
      if (sheet.scrollTop > 0 || y - sheet.getBoundingClientRect().top > 72) return;
      start = y;
    }, { passive: true });
    sheet.addEventListener("touchmove", (e) => {
      if (start === null) return;
      const move = e.touches[0].clientY - start;
      // Vuốt lên thì để trình duyệt cuộn khung như bình thường
      if (distance === 0 && move <= 0) {
        start = null;
        return;
      }
      e.preventDefault();
      distance = Math.max(0, move);
      sheet.style.transition = "none";
      sheet.style.transform = `translateY(${distance}px)`;
    }, { passive: false });
    sheet.addEventListener("touchend", () => {
      const close = distance > 90;
      reset();
      if (close) sheet.querySelector(".close-btn, .rr-room-modal-close")?.click();
    });
    sheet.addEventListener("touchcancel", reset);
  });
})();

;
// ===== LIQUID GLASS (chỉ hiển thị). Muốn bỏ: xoá hết khối này và khối CSS cùng tên. =====
(() => {
  // 1. Vệt sáng theo chuột / ngón tay
  const glass = ".card, .primary-btn, .secondary-btn, .theme-btn, .nav-btn";
  let lit = null;
  const clear = () => {
    lit?.style.removeProperty("--mx");
    lit?.style.removeProperty("--my");
    lit = null;
  };
  const move = (e) => {
    const target = e.target.closest?.(glass);
    if (target !== lit) clear();
    if (!target) return;
    const box = target.getBoundingClientRect();
    target.style.setProperty("--mx", e.clientX - box.left + "px");
    target.style.setProperty("--my", e.clientY - box.top + "px");
    lit = target;
  };
  addEventListener("pointermove", move, { passive: true });
  addEventListener("pointerdown", move, { passive: true });
  addEventListener("pointercancel", clear);
  addEventListener("pointerup", (e) => e.pointerType !== "mouse" && clear());

  const tabs = document.querySelector(".ios-tabs");
  if (!tabs) return;

  // 2. Viên chọn co giãn như giọt nước khi chuyển tab
  const pill = tabs.querySelector(".ios-pill");
  let last = tabs.style.getPropertyValue("--index");
  new MutationObserver(() => {
    const index = tabs.style.getPropertyValue("--index");
    if (index === last) return;
    last = index;
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    pill.animate(
      [{ scale: "1 1" }, { scale: "1.35 0.82" }, { scale: "0.92 1.08" }, { scale: "1 1" }],
      { duration: 520, easing: "ease-out" },
    );
  }).observe(tabs, { attributes: true, attributeFilter: ["style"] });

  // 3. Khúc xạ ở mép thanh tab (Safari / Firefox chưa hỗ trợ, giữ kính mờ thường)
  if (!navigator.userAgentData) return;
  const NS = "http://www.w3.org/2000/svg";
  const svg = document.createElementNS(NS, "svg");
  svg.setAttribute("width", "0");
  svg.setAttribute("height", "0");
  svg.setAttribute("aria-hidden", "true");
  svg.style.position = "absolute";
  svg.innerHTML =
    '<filter id="lg-refract" x="0" y="0" width="100%" height="100%" color-interpolation-filters="sRGB">' +
    '<feImage result="map" preserveAspectRatio="none" x="0" y="0"/>' +
    '<feDisplacementMap in="SourceGraphic" in2="map" scale="36" xChannelSelector="R" yChannelSelector="G"/>' +
    "</filter>";
  document.body.append(svg);
  const image = svg.querySelector("feImage");

  // Bản đồ độ lệch: đỏ = lệch ngang, xanh lá = lệch dọc, mạnh dần về phía mép
  const draw = () => {
    const w = tabs.offsetWidth;
    const h = tabs.offsetHeight;
    if (!w || !h) return;
    const canvas = document.createElement("canvas");
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext("2d");
    const data = ctx.createImageData(w, h);
    const r = h / 2;
    const bezel = 22;
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        const dx = x + 0.5 - Math.min(Math.max(x + 0.5, r), w - r);
        const dy = y + 0.5 - r;
        const dist = Math.hypot(dx, dy) || 1;
        const edge = Math.max(0, 1 - Math.max(0, r - dist) / bezel) ** 2;
        const i = (y * w + x) * 4;
        data.data[i] = 128 - (dx / dist) * edge * 127;
        data.data[i + 1] = 128 - (dy / dist) * edge * 127;
        data.data[i + 2] = 128;
        data.data[i + 3] = 255;
      }
    }
    ctx.putImageData(data, 0, 0);
    image.setAttribute("href", canvas.toDataURL());
    image.setAttribute("width", w);
    image.setAttribute("height", h);
    tabs.classList.add("has-refraction");
  };
  new ResizeObserver(draw).observe(tabs);
})();

;
      import { initializeApp } from "https://www.gstatic.com/firebasejs/12.1.0/firebase-app.js";

      import {
        getFirestore,
        collection,
        addDoc,
        updateDoc,
        deleteDoc,
        doc,
        getDoc,
        getDocs,
        getDocsFromServer,
        setDoc,
        onSnapshot,
        serverTimestamp,
        Timestamp,
        writeBatch,
        arrayUnion,
        arrayRemove,
        deleteField,
      } from "https://www.gstatic.com/firebasejs/12.1.0/firebase-firestore.js";

    const firebaseConfig = {
        apiKey: "AIzaSyB-0fPuTelYXlHLIpjQ7E_Nj9cTAYbrEU",
        authDomain: "lognote-6f697.firebaseapp.com",
        projectId: "lognote-6f697",
        storageBucket: "lognote-6f697.firebasestorage.app",
        messagingSenderId: "919811506375",
        appId: "1:919811506375:web:e3cef6f5f77b1707f07ee2",
      };

      let db = null;
      let transactions = [];
      let editingId = null;
      let currentTransactionType = "income";
      let weeklyChart = null;
      // =====================================
      // ROOM RENT - GLOBAL STATE
      // Khởi tạo trước Firebase / initializeAccounts()
      // =====================================

      let roomRentRooms = [];
      let roomRentBills = [];

      let roomRentConfig = {
        electricityRate: 4000,
        waterRate: 25000,
      };

      let editingRoomRentRoomId = null;
      let editingRoomRentBillId = null;

      let roomRentLoadedAccountId = null;
      let currentRoomPaymentDetail = null;
      // =====================================
      // TRANSFER
      // =====================================
      let editingTransferId = null;
      window.startPasswordSetup = function () {
        const passwordInput = document.getElementById("lockPassword");
        const confirmField = document.getElementById("lockConfirmField");
        const errorBox = document.getElementById("lockError");

        // Chuyển sang chế độ thiết lập mật khẩu mới
        showLockScreen(true);

        // Xóa nội dung cũ
        if (passwordInput) passwordInput.value = "";

        const confirmInput = confirmField?.querySelector("input");
        if (confirmInput) confirmInput.value = "";

        if (errorBox) {
          errorBox.textContent =
            "Hãy tạo mật khẩu mới và nhập lại để xác nhận.";
        }
      };
      /* =====================================
         CUSTOM APP DIALOG
      ===================================== */

      let appDialogResolver = null;
      let appDialogIsConfirm = false;

      window.showAppDialog = function ({
        title = "Thông báo",
        message = "",
        type = "info",
        confirm = false,
        confirmText = "Đồng ý",
        cancelText = "Hủy",
      } = {}) {
        const backdrop = document.getElementById("appDialogBackdrop");
        const titleElement = document.getElementById("appDialogTitle");
        const messageElement = document.getElementById("appDialogMessage");
        const iconElement = document.getElementById("appDialogIcon");
        const confirmButton = document.getElementById("appDialogConfirm");
        const cancelButton = document.getElementById("appDialogCancel");

        // Nếu dialog cũ còn mở, kết thúc dialog cũ trước khi mở dialog mới.
        if (appDialogResolver) {
          const previousResolver = appDialogResolver;
          appDialogResolver = null;
          previousResolver(false);
        }

        titleElement.textContent = title;
        messageElement.textContent = message;

        const dialogIcons = {
          info: "ℹ️",
          success: "✅",
          warning: "⚠️",
          error: "❌",
          danger: "🗑️",
        };

        iconElement.textContent = dialogIcons[type] || dialogIcons.info;
        iconElement.className = "app-dialog-icon";
        if (["success", "error", "danger", "warning"].includes(type)) {
          iconElement.classList.add(type);
        }

        confirmButton.textContent = confirmText;
        cancelButton.textContent = cancelText;
        confirmButton.className = "primary-btn app-dialog-confirm";
        if (type === "danger") {
          confirmButton.classList.add("danger");
        }

        cancelButton.style.display = confirm ? "" : "none";
        appDialogIsConfirm = confirm;

        backdrop.classList.add("show");
        backdrop.setAttribute("aria-hidden", "false");

        return new Promise((resolve) => {
          appDialogResolver = resolve;
          confirmButton.focus();
        });
      };

      window.closeAppDialog = function (result = false) {
        const backdrop = document.getElementById("appDialogBackdrop");
        backdrop.classList.remove("show");
        backdrop.setAttribute("aria-hidden", "true");

        if (appDialogResolver) {
          const resolve = appDialogResolver;
          appDialogResolver = null;
          resolve(result);
        }
      };

      document
        .getElementById("appDialogConfirm")
        .addEventListener("click", () => {
          window.closeAppDialog(true);
        });

      document
        .getElementById("appDialogCancel")
        .addEventListener("click", () => {
          window.closeAppDialog(false);
        });

      document
        .getElementById("appDialogBackdrop")
        .addEventListener("click", (event) => {
          if (event.target.id === "appDialogBackdrop") {
            window.closeAppDialog(false);
          }
        });
      /* =====================================
   MULTI ACCOUNT + APP LOCK
===================================== */

      const LOCK_DURATION_MS = 8 * 60 * 60 * 1000;

      const SELECTED_ACCOUNT_KEY = "money_log_selected_account";
      const LOCK_EXPIRY_KEY = "money_log_app_lock_expiry";
      const ADMIN_SESSION_KEY = "money_log_admin_session";
      let adminSessionId = null;
      try {
        adminSessionId = localStorage.getItem(ADMIN_SESSION_KEY);
      } catch (_) {}
      let unsubscribeTransactions = null;
      let unsubscribeAdminNotifications = null;
      let adminNotifications = [];

      let isSettingUpPassword = false;
      let lockExpiry = 0;
      let lockTimer = null;

      let lockConfigExists = false;
      let lockPasswordHash = null;

      let isAppUnlocked = false;
      let lockActionInProgress = false;

      let currentAccountId = null;
      let currentAccountName = "";
      let currentAccountRole = "user";

      // true khi màn hình chọn Account được mở bởi Admin
      let accountScreenAdminMode = false;

      let accounts = [];
      let hiddenAccounts = [];

      let accountCategories = [];

      const DEFAULT_CATEGORIES = [
        "Tiền trọ",
        "Tiền điện",
        "Ăn uống",
        "Mua sắm",
        "Khác",
      ];
      let roomPaymentModalData = null;
      /* =====================================
   PASSWORD
===================================== */

      function hashPassword(password) {
        return crypto.subtle
          .digest("SHA-256", new TextEncoder().encode(password))
          .then((digest) =>
            Array.from(new Uint8Array(digest))
              .map((byte) => byte.toString(16).padStart(2, "0"))
              .join(""),
          );
      }

      /* =====================================
   ACCOUNT PATH HELPERS
===================================== */

      function getAccountTransactionsRef() {
        if (!db || !currentAccountId) {
          throw new Error("Chưa chọn tài khoản.");
        }

        return collection(db, "accounts", currentAccountId, "transactions");
      }

      function getAccountTransactionRef(id) {
        if (!db || !currentAccountId) {
          throw new Error("Chưa chọn tài khoản.");
        }

        return doc(db, "accounts", currentAccountId, "transactions", id);
      }

      function getAccountLockRef() {
        if (!db || !currentAccountId) {
          throw new Error("Chưa chọn tài khoản.");
        }

        return doc(db, "accounts", currentAccountId, "settings", "appLock");
      }
      /* =====================================
         NHIỀU NGÂN HÀNG
         source vẫn là "cash" / "bank"; bankId cho biết ngân hàng nào.
         Trong ô chọn: "cash", "bank" (chưa phân loại), "bank:<id>".
      ===================================== */
      let accountBanks = [];
      let unsortedBalance = 0; // tiền "Ngân hàng" trong Số dư chưa gắn ngân hàng

      const needsBankPick = (...ids) =>
        ids.some(
          (id) => document.getElementById(id)?.selectedOptions[0]?.dataset.pick,
        );
      const askBankPick = () =>
        window.showAppDialog({
          title: "Chưa chọn ngân hàng",
          message: "Vui lòng chọn ngân hàng cho giao dịch này.",
          type: "warning",
        });

      function getAccountBanksRef() {
        if (!db || !currentAccountId) throw new Error("Chưa chọn tài khoản.");
        return doc(db, "accounts", currentAccountId, "settings", "banks");
      }

      async function loadAccountBanks() {
        const accountId = currentAccountId;
        accountBanks = [];
        try {
          const snapshot = await getDoc(getAccountBanksRef());
          if (accountId !== currentAccountId) return;
          accountBanks =
            snapshot.exists() && Array.isArray(snapshot.data().banks)
              ? snapshot.data().banks
              : [];
        } catch (error) {
          console.error("Load banks error:", error);
        }
        refreshBankUI();
      }

      const sourceValue = (source, bankId) =>
        source === "bank" ? (bankId ? "bank:" + bankId : "bank") : "cash";

      function parseSourceValue(value) {
        const [source, bankId = ""] = String(value || "cash").split(":");
        return { source, bankId };
      }

      function bankName(bankId) {
        return accountBanks.find((bank) => bank.id === bankId)?.name || "";
      }

      // Đổ danh sách vào ô chọn nguồn tiền. Ngân hàng đã ẩn chỉ hiện khi đang được chọn.
      function fillSourceSelect(id, value, allOption) {
        const select = document.getElementById(id);
        if (!select) return;
        const current = value ?? select.value;
        const options = [];
        if (allOption) options.push(["all", "Tất cả nguồn tiền"]);
        options.push(["cash", "💵 Tiền mặt"]);
        const banks = accountBanks.filter(
          (bank) => !bank.hidden || current === "bank:" + bank.id,
        );
        if (!banks.length) options.push(["bank", "🏦 Ngân hàng"]);
        else {
          if (allOption) options.push(["bank", "🏦 Tất cả ngân hàng"]);
          banks.forEach((bank) =>
            options.push(["bank:" + bank.id, "🏦 " + bank.name]),
          );
          if (!allOption) {
            // Còn tiền cũ chưa gắn ngân hàng thì vẫn cho chuyển đi / sửa
            const legacy =
              (id === "transferFrom" && unsortedBalance !== 0) ||
              (id === "roomPaymentSource" &&
                roomPaymentModalData?.mode === "edit" &&
                roomSlotAmount("bank") > 0);
            if (legacy) options.push(["bank", "🏦 Chưa phân loại"]);
            // Đang sửa giao dịch cũ: bắt chọn ngân hàng, không tự nhảy sang Tiền mặt
            else if (current === "bank")
              options.push(["bank", "🏦 Chọn ngân hàng…", true]);
          }
        }
        select.innerHTML = options
          .map(
            ([v, label, pick]) =>
              `<option value="${escapeHtml(v)}"${pick ? ' data-pick="1"' : ""}>${escapeHtml(label)}</option>`,
          )
          .join("");
        select.value = current;
        if (select.selectedIndex < 0) select.value = options[0][0];
      }

      function refreshBankUI() {
        fillRecurringSelects();
        fillSourceSelect("filterSource", undefined, true);
        [
          "transactionSource",
          "transferFrom",
          "transferTo",
          "roomPaymentSource",
          "loanSource",
        ].forEach((id) => fillSourceSelect(id));
        renderBankSettings();
        if (isAppUnlocked) renderEverything();
      }

      function balanceClass(value) {
        if (!value) return "";
        return value > 0 ? "balance-positive" : "balance-negative";
      }

      // Số dư từng ngân hàng, cùng công thức với dòng "Ngân hàng" của thẻ tương ứng
      function renderBankBreakdown(valueId, totals) {
        const row = document
          .getElementById(valueId)
          ?.closest(".kpi-source-row");
        if (!row) return;
        let box = row.parentElement.querySelector(".bank-breakdown");
        if (!box) {
          box = document.createElement("div");
          box.className = "bank-breakdown";
          row.after(box);
        }
        const rows = accountBanks
          .map((bank) => [bank.name, totals.get(bank.id) || 0, bank.hidden])
          .filter(([, amount, hidden]) => !hidden || amount !== 0);
        const other = [...totals]
          .filter(([id]) => !bankName(id))
          .reduce((sum, [, amount]) => sum + amount, 0);
        if (accountBanks.length && other !== 0)
          rows.push(["Chưa phân loại", other]);
        box.innerHTML = accountBanks.length
          ? rows
              .map(
                ([name, amount]) =>
                  `<div class="bank-row"><span>${escapeHtml(name)}</span><strong class="${valueId === "balanceBankValue" ? balanceClass(amount) : ""}">${formatMoney(amount)}</strong></div>`,
              )
              .join("")
          : "";
      }

      function renderBankBalances() {
        const personal = new Map();
        const rent = new Map();
        const add = (map, id, amount) =>
          map.set(id || "", (map.get(id || "") || 0) + amount);
        const income = new Map();
        const expense = new Map();
        const monthExpense = new Map();
        const month = getCurrentMonth();

        transactions.forEach((item) => {
          const amount = Number(item.amount || 0);
          const isRent =
            item.type === "income"
              ? item.incomeKind === "rent"
              : item.fundType === "rent";
          if (item.type === "transfer") {
            if (isRent) return;
            if (item.fromSource === "bank")
              add(personal, item.fromBankId, -amount);
            if (item.toSource === "bank") add(personal, item.toBankId, amount);
          } else if (item.source === "bank") {
            add(
              isRent ? rent : personal,
              item.bankId,
              item.type === "income" ? amount : -amount,
            );
            if (!isRent) {
              add(
                item.type === "income" ? income : expense,
                item.bankId,
                amount,
              );
              if (
                item.type === "expense" &&
                String(item.date || "").startsWith(month)
              )
                add(monthExpense, item.bankId, amount);
            }
          }
        });

        roomRentBills.forEach((bill) => {
          let left = Number(bill.paidBank || 0);
          Object.entries(bill.paidByBank || {}).forEach(([id, amount]) => {
            add(rent, id, Number(amount || 0));
            left -= Number(amount || 0);
          });
          if (left) add(rent, "", left);
        });

        renderBankBreakdown("balanceBankValue", personal);
        renderBankBreakdown("rentIncomeBankValue", rent);
        renderBankBreakdown("incomeBankValue", income);
        renderBankBreakdown("expenseBankValue", expense);
        renderBankBreakdown("monthExpenseBankValue", monthExpense);
        unsortedBalance = [...personal]
          .filter(([id]) => !bankName(id))
          .reduce((sum, [, amount]) => sum + amount, 0);
      }

      /* ----- Settings: Ngân hàng của tôi ----- */
      function renderBankSettings() {
        const list = document.getElementById("bankSettingsList");
        if (!list) return;
        list.innerHTML = accountBanks.length
          ? accountBanks
              .map(
                (
                  bank,
                ) => `<div class="bank-setting-row${bank.hidden ? " is-hidden" : ""}">
                  <span>${escapeHtml(bank.name)}${bank.hidden ? " (đã ẩn)" : ""}</span>
                  <button type="button" class="action-btn" data-bank-rename="${escapeHtml(bank.id)}">Đổi tên</button>
                  <button type="button" class="action-btn" data-bank-toggle="${escapeHtml(bank.id)}">${bank.hidden ? "Hiện" : "Ẩn"}</button>
                </div>`,
              )
              .join("")
          : '<div class="settings-description">Chưa có ngân hàng nào.</div>';
        list
          .querySelectorAll("[data-bank-rename]")
          .forEach((button) =>
            button.addEventListener("click", () =>
              renameBank(button.dataset.bankRename),
            ),
          );
        list
          .querySelectorAll("[data-bank-toggle]")
          .forEach((button) =>
            button.addEventListener("click", () =>
              saveBanks(
                accountBanks.map((bank) =>
                  bank.id === button.dataset.bankToggle
                    ? { ...bank, hidden: !bank.hidden }
                    : bank,
                ),
              ),
            ),
          );
      }

      async function saveBanks(next) {
        const message = document.getElementById("bankSettingsMessage");
        if (!isAppUnlocked || !currentAccountId) return false;
        try {
          await setDoc(getAccountBanksRef(), {
            banks: next,
            updatedAt: serverTimestamp(),
          });
          accountBanks = next;
          message.textContent = "";
          refreshBankUI();
          return true;
        } catch (error) {
          console.error("Save banks error:", error);
          message.textContent =
            "Không lưu được: " + (error.message || "lỗi không xác định");
          return false;
        }
      }

      const bankNameTaken = (name, exceptId) =>
        accountBanks.some(
          (bank) =>
            bank.id !== exceptId &&
            bank.name.toLowerCase() === name.toLowerCase(),
        );

      window.addBank = async function () {
        const input = document.getElementById("newBankName");
        const name = input.value.trim();
        if (!name) return;
        if (bankNameTaken(name)) {
          document.getElementById("bankSettingsMessage").textContent =
            "Ngân hàng này đã có.";
          return;
        }
        const id =
          "b" +
          Date.now().toString(36) +
          Math.random().toString(36).slice(2, 6);
        if (await saveBanks([...accountBanks, { id, name, hidden: false }]))
          input.value = "";
      };

      async function renameBank(id) {
        const name = window
          .prompt("Tên mới của ngân hàng:", bankName(id))
          ?.trim();
        if (!name || bankNameTaken(name, id)) return;
        await saveBanks(
          accountBanks.map((bank) =>
            bank.id === id ? { ...bank, name } : bank,
          ),
        );
      }

      function getAccountCategoriesRef() {
        if (!db || !currentAccountId) {
          throw new Error("Chưa chọn tài khoản.");
        }

        return doc(db, "accounts", currentAccountId, "settings", "categories");
      }

      /* =====================================
   ACCOUNT CATEGORIES
===================================== */

      function createCategoryId() {
        if (crypto.randomUUID) {
          return crypto.randomUUID();
        }

        return Date.now().toString(36) + Math.random().toString(36).slice(2);
      }
      function sortCategories(categories) {
        return [...categories].sort((a, b) =>
          String(a.name || "").localeCompare(String(b.name || ""), "vi", {
            sensitivity: "base",
          }),
        );
      }

      function normalizeCategories(categories) {
        if (!Array.isArray(categories)) {
          return [];
        }

        const result = [];
        const seen = new Set();

        categories.forEach((item) => {
          let id = "";
          let name = "";

          if (typeof item === "string") {
            name = item.trim();
            id = createCategoryId();
          } else if (item && typeof item === "object") {
            id = String(item.id || createCategoryId());
            name = String(item.name || "").trim();
          }

          if (!name) return;

          const key = name.toLowerCase();

          if (seen.has(key)) return;

          seen.add(key);

          result.push({
            id,
            name,
          });
        });

        return sortCategories(result);
      }

      async function loadAccountCategories() {
        if (!db || !currentAccountId) {
          accountCategories = [];
          return [];
        }

        try {
          const categoryRef = getAccountCategoriesRef();
          const categorySnap = await getDoc(categoryRef);

          if (!categorySnap.exists()) {
            accountCategories = DEFAULT_CATEGORIES.map((name) => ({
              id: createCategoryId(),
              name,
            }));

            await setDoc(categoryRef, {
              categories: accountCategories,
              updatedAt: serverTimestamp(),
            });

            return accountCategories;
          }

          const data = categorySnap.data();

          const normalized = normalizeCategories(data.categories);

          if (!normalized.length) {
            accountCategories = DEFAULT_CATEGORIES.map((name) => ({
              id: createCategoryId(),
              name,
            }));

            await setDoc(categoryRef, {
              categories: accountCategories,
              updatedAt: serverTimestamp(),
            });

            return accountCategories;
          }

          accountCategories = normalized;
          fillRecurringSelects();

          return accountCategories;
        } catch (error) {
          console.error("Load account categories error:", error);

          accountCategories = [];

          throw error;
        }
      }

      async function saveAccountCategories() {
        if (!db || !currentAccountId || !isAppUnlocked) {
          return;
        }

        await setDoc(
          getAccountCategoriesRef(),
          {
            categories: accountCategories,
            updatedAt: serverTimestamp(),
          },
          { merge: true },
        );
      }
      function renderCategoryOptions(selectedValue = "") {
        const select = document.getElementById("transactionCategory");

        if (!select) return;

        const categories = sortCategories(accountCategories);
        /*
    Transaction cũ có Category đã bị xóa:
    vẫn giữ Category cũ trong dropdown khi edit.
  */
        if (
          selectedValue &&
          !categories.some((category) => category.name === selectedValue)
        ) {
          categories.push({
            id: "__legacy__",
            name: selectedValue,
          });
        }

        select.innerHTML = categories
          .map(
            (category) => `
        <option value="${escapeHtml(category.name)}">
          ${escapeHtml(category.name)}
        </option>
      `,
          )
          .join("");

        if (selectedValue) {
          select.value = selectedValue;
        }

        if (!select.value && categories.length) {
          select.value = categories[0].name;
        }
      }
      function renderCategoryFilterOptions(selectedValue = "all") {
        const select = document.getElementById("filterCategory");

        if (!select) return;

        select.innerHTML = `
    <option value="all">Tất cả</option>

    ${sortCategories(accountCategories)
      .map(
        (category) => `
      <option value="${escapeHtml(category.name)}">
        ${escapeHtml(category.name)}
      </option>
    `,
      )
      .join("")}
  `;

        select.value = selectedValue;

        if (select.value !== selectedValue) {
          select.value = "all";
        }
      }
      function refreshCategoryUI() {
        const transactionCategory = document.getElementById(
          "transactionCategory",
        );

        const selectedTransactionCategory = transactionCategory?.value || "";

        const filterCategory = document.getElementById("filterCategory");

        const selectedFilterCategory = filterCategory?.value || "all";

        renderCategoryOptions(selectedTransactionCategory);

        renderCategoryFilterOptions(selectedFilterCategory);

        renderCategorySettings();
        renderCategoryList();
      }
      /* =====================================
   CATEGORY SETTINGS UI
===================================== */

      function updateCategorySettingsAccountName() {
        const element = document.getElementById("categorySettingsAccountName");

        if (element) {
          element.textContent = currentAccountName || "—";
        }
      }

      function renderCategorySettings() {
        fillRecurringSelects();
        const list = document.getElementById("categorySettingsList");

        const message = document.getElementById("categorySettingsMessage");

        if (!list) return;

        updateCategorySettingsAccountName();

        if (!isAppUnlocked || !currentAccountId) {
          list.innerHTML = "";

          if (message) {
            message.textContent = "";
          }

          return;
        }

        if (!accountCategories.length) {
          list.innerHTML = `
      <div class="empty-state">
        Chưa có danh mục nào.
      </div>
    `;

          return;
        }

        if (message) {
          message.textContent = "";
        }

        list.innerHTML = `
    <div class="category-settings-list">
      ${sortCategories(accountCategories)
        .map(
          (category) => `
            <div
              class="category-settings-row"
              data-category-row="${escapeHtml(category.id)}"
            >
              <div class="category-settings-name">
                ${escapeHtml(category.name)}
              </div>

              <div class="category-settings-actions">
                <button
                  type="button"
                  class="category-settings-btn"
                  data-edit-category="${escapeHtml(category.id)}"
                >
                  Sửa
                </button>

                <button
                  type="button"
                  class="category-settings-btn danger"
                  data-delete-category="${escapeHtml(category.id)}"
                >
                  Xóa
                </button>
              </div>
            </div>
          `,
        )
        .join("")}
    </div>
  `;

        list.querySelectorAll("[data-edit-category]").forEach((button) => {
          button.addEventListener("click", () => {
            editCategory(button.dataset.editCategory);
          });
        });

        list.querySelectorAll("[data-delete-category]").forEach((button) => {
          button.addEventListener("click", () => {
            deleteCategory(button.dataset.deleteCategory);
          });
        });
      }

      async function addCategory() {
        if (!db || !isAppUnlocked || !currentAccountId) {
          return;
        }

        const input = document.getElementById("newCategoryName");

        if (!input) return;

        const name = input.value.trim();

        if (!name) {
          await window.showAppDialog({
            title: "Thiếu tên danh mục",
            message: "Vui lòng nhập tên danh mục.",
            type: "warning",
          });

          input.focus();
          return;
        }

        const exists = accountCategories.some(
          (category) => category.name.toLowerCase() === name.toLowerCase(),
        );

        if (exists) {
          await window.showAppDialog({
            title: "Danh mục đã tồn tại",
            message: `Danh mục "${name}" đã tồn tại trong tài khoản này.`,
            type: "warning",
          });

          input.focus();
          return;
        }

        try {
          accountCategories.push({
            id: createCategoryId(),
            name,
          });

          await saveAccountCategories();

          input.value = "";

          refreshCategoryUI();

          await window.showAppDialog({
            title: "Đã thêm danh mục",
            message: `Danh mục "${name}" đã được thêm.`,
            type: "success",
          });
        } catch (error) {
          console.error("Add category error:", error);

          await window.showAppDialog({
            title: "Không thể thêm danh mục",
            message: error.message || "Lỗi không xác định.",
            type: "error",
          });
        }
      }

      async function updateTransactionsCategory(
        oldCategoryName,
        newCategoryName,
      ) {
        if (!db || !currentAccountId || !isAppUnlocked) {
          return;
        }

        const matchingTransactions = transactions.filter(
          (item) => item.category === oldCategoryName,
        );

        if (!matchingTransactions.length) {
          return;
        }

        await Promise.all(
          matchingTransactions.map((item) =>
            updateDoc(getAccountTransactionRef(item.id), {
              category: newCategoryName,
              updatedAt: serverTimestamp(),
            }),
          ),
        );

        // Cập nhật local state ngay,
        // không cần chờ realtime listener.
        transactions = transactions.map((item) =>
          item.category === oldCategoryName
            ? {
                ...item,
                category: newCategoryName,
              }
            : item,
        );
      }

      async function editCategory(categoryId) {
        if (!db || !isAppUnlocked || !currentAccountId) {
          return;
        }

        const category = accountCategories.find(
          (item) => item.id === categoryId,
        );

        if (!category) return;

        const row = document.querySelector(
          `[data-category-row="${CSS.escape(categoryId)}"]`,
        );

        if (!row) return;

        row.innerHTML = `
    <input
      type="text"
      class="category-edit-input"
      value="${escapeHtml(category.name)}"
      maxlength="50"
      autocomplete="off"
    />

    <div class="category-settings-actions">
      <button
        type="button"
        class="category-settings-btn"
        data-save-category
      >
        Lưu
      </button>

      <button
        type="button"
        class="category-settings-btn"
        data-cancel-category
      >
        Hủy
      </button>
    </div>
  `;

        const input = row.querySelector(".category-edit-input");

        const saveButton = row.querySelector("[data-save-category]");

        const cancelButton = row.querySelector("[data-cancel-category]");

        input.focus();
        input.select();

        cancelButton.addEventListener("click", () => {
          renderCategorySettings();
        });

        saveButton.addEventListener("click", async () => {
          const name = input.value.trim();

          if (!name) {
            await window.showAppDialog({
              title: "Tên danh mục không hợp lệ",
              message: "Tên danh mục không được để trống.",
              type: "warning",
            });

            input.focus();
            return;
          }

          const duplicate = accountCategories.some(
            (item) =>
              item.id !== categoryId &&
              item.name.toLowerCase() === name.toLowerCase(),
          );

          if (duplicate) {
            await window.showAppDialog({
              title: "Danh mục đã tồn tại",
              message: `Danh mục "${name}" đã tồn tại.`,
              type: "warning",
            });

            input.focus();
            return;
          }

          try {
            const oldName = category.name;

            // Cập nhật Category trong các transaction cũ trước
            await updateTransactionsCategory(oldName, name);

            // Sau đó mới đổi tên Category
            category.name = name;

            await saveAccountCategories();

            refreshCategoryUI();

            // Render lại Transactions ngay
            renderTransactions();

            // Render lại Dashboard
            renderDashboard();
            await window.showAppDialog({
              title: "Đã cập nhật danh mục",
              message: `"${oldName}" → "${name}"`,
              type: "success",
            });
          } catch (error) {
            console.error("Edit category error:", error);

            await window.showAppDialog({
              title: "Không thể sửa danh mục",
              message: error.message || "Lỗi không xác định.",
              type: "error",
            });

            renderCategorySettings();
          }
        });

        input.addEventListener("keydown", (event) => {
          if (event.key === "Enter") {
            event.preventDefault();
            saveButton.click();
          }

          if (event.key === "Escape") {
            event.preventDefault();
            renderCategorySettings();
          }
        });
      }
      async function clearTransactionsCategory(categoryName) {
        if (!db || !currentAccountId || !isAppUnlocked) {
          return;
        }

        const matchingTransactions = transactions.filter(
          (item) => item.category === categoryName,
        );

        if (!matchingTransactions.length) {
          return;
        }

        await Promise.all(
          matchingTransactions.map((item) =>
            updateDoc(getAccountTransactionRef(item.id), {
              category: "",
              updatedAt: serverTimestamp(),
            }),
          ),
        );

        transactions = transactions.map((item) =>
          item.category === categoryName
            ? {
                ...item,
                category: "",
              }
            : item,
        );
      }
      async function deleteCategory(categoryId) {
        if (!db || !isAppUnlocked || !currentAccountId) {
          return;
        }

        if (accountCategories.length <= 1) {
          await window.showAppDialog({
            title: "Không thể xóa",
            message: "Tài khoản phải có ít nhất 1 danh mục.",
            type: "warning",
          });

          return;
        }

        const category = accountCategories.find(
          (item) => item.id === categoryId,
        );

        if (!category) return;

        const confirmed = await window.showAppDialog({
          title: "Xóa danh mục?",
          message:
            `Bạn có chắc muốn xóa danh mục "${category.name}"?\n\n` +
            "Các giao dịch cũ sẽ không bị xóa.",
          type: "danger",
          confirm: true,
          confirmText: "Xóa danh mục",
          cancelText: "Hủy",
        });

        if (!confirmed) return;

        try {
          // Xóa Category khỏi các transaction cũ
          // nhưng KHÔNG xóa transaction.
          await clearTransactionsCategory(category.name);

          accountCategories = accountCategories.filter(
            (item) => item.id !== categoryId,
          );

          await saveAccountCategories();

          refreshCategoryUI();

          // Cập nhật giao diện ngay
          renderTransactions();
          renderDashboard();

          await window.showAppDialog({
            title: "Đã xóa danh mục",
            message: `Danh mục "${category.name}" đã được xóa.`,
            type: "success",
          });
        } catch (error) {
          console.error("Delete category error:", error);

          await window.showAppDialog({
            title: "Không thể xóa danh mục",
            message: error.message || "Lỗi không xác định.",
            type: "error",
          });
        }
      }
      /* =====================================
   ACCOUNT UI
===================================== */

      function updateCurrentAccountButton() {
        applyFeatureVisibility();
        const button = document.getElementById("currentAccountBtn");

        if (!button) return;

        updateAdminViewBanner();
        const isAdminUnlocked =
          isAppUnlocked &&
          (currentAccountRole === "admin" || isAdminViewing());

        // Chỉ Admin đang unlock mới thấy nút Switch Account
        button.style.display = isAdminUnlocked ? "" : "none";

        if (!isAdminUnlocked) {
          return;
        }

        button.textContent = "👤 " + (currentAccountName || "Tài khoản") + " ▾";
      }

      function showAccountScreen(adminMode = false) {
        accountScreenAdminMode = Boolean(adminMode);

        document.getElementById("accountScreen").classList.remove("hidden");

        document.getElementById("appLockScreen").classList.add("hidden");
      }

      function hideAccountScreen() {
        document.getElementById("accountScreen").classList.add("hidden");
      }
      // =====================================
      // BACK TO ACCOUNT SELECTION
      // =====================================
      window.backToAccountSelection = async function () {
        if (lockActionInProgress) return;

        lockActionInProgress = true;

        try {
          // Xóa thông tin Account đang chọn
          currentAccountId = null;
          currentAccountName = "";
          currentAccountRole = "user";

          lockPasswordHash = null;
          lockConfigExists = false;
          isAppUnlocked = false;
          lockExpiry = 0;

          // Xóa trạng thái Account đã chọn
          localStorage.removeItem(SELECTED_ACCOUNT_KEY);
          localStorage.removeItem(LOCK_EXPIRY_KEY);

          // Xóa mật khẩu và thông báo lỗi
          document.getElementById("lockPassword").value = "";
          document.getElementById("lockError").textContent = "";

          // Tải danh sách Account trước
          await loadAccounts();
          renderAccountList();

          setFirebaseStatus("● Chọn tài khoản", "");

          // Chỉ hiện màn hình khi mọi thứ đã sẵn sàng
          showAccountScreen(false);
        } catch (error) {
          console.error("Back to account selection error:", error);

          document.getElementById("lockError").textContent =
            "Không thể tải danh sách tài khoản. Vui lòng thử lại.";
        } finally {
          lockActionInProgress = false;
        }
      };

      window.showCreateAccountForm = function () {
        document.getElementById("createAccountModal").classList.add("show");

        document.getElementById("newAccountName").focus();
      };
      window.hideCreateAccountForm = function () {
        document.getElementById("createAccountModal").classList.remove("show");

        document.getElementById("newAccountName").value = "";
        document.getElementById("newAccountPassword").value = "";
        document.getElementById("confirmNewAccountPassword").value = "";

        const accountError = document.getElementById("accountScreenError");
        const adminError = document.getElementById("adminCreateAccountError");

        if (accountError) accountError.textContent = "";
        if (adminError) adminError.textContent = "";
      };
      async function loadAccounts() {
        if (!db) return [];

        const snapshot = await getDocsFromServer(collection(db, "accounts"));

        hiddenAccounts = [];
        const loadedAccounts = snapshot.docs
          .map((item) => ({
            id: item.id,
            ...item.data(),
          }))
          .sort((a, b) =>
            String(a.name || "").localeCompare(String(b.name || "")),
          )
          // Tài khoản đã ẩn được tách riêng, dữ liệu vẫn còn trên Firebase
          .filter((account) => {
            if (!account.deletedAt) return true;
            hiddenAccounts.push(account);
            return false;
          });

        // Account cũ chưa có role:
        // nếu chưa có Admin nào thì Account đầu tiên sẽ trở thành Admin.
        const hasAdmin = loadedAccounts.some(
          (account) => account.role === "admin",
        );

        if (!hasAdmin && loadedAccounts.length) {
          const firstAccount = loadedAccounts[0];

          await updateDoc(doc(db, "accounts", firstAccount.id), {
            role: "admin",
            updatedAt: serverTimestamp(),
          });

          firstAccount.role = "admin";
        }

        accounts = loadedAccounts.map((account) => ({
          ...account,
          role: account.role === "admin" ? "admin" : "user",
        }));

        return accounts;
      }

      function renderAccountList() {
        const container = document.getElementById("accountList");

        if (!container) return;

        if (!accounts.length) {
          container.innerHTML = `
      <div class="empty-state">
        Chưa có tài khoản nào.
      </div>
    `;
          return;
        }

        container.innerHTML = accounts
          .map((account) => {
            const safeId = escapeHtml(account.id);
            const safeName = escapeHtml(account.name || "Tài khoản chưa đặt tên");

            return `
        <button
          type="button"
          class="secondary-btn"
          data-account-id="${safeId}"
          style="
            width:100%;
            text-align:left;
            margin-bottom:8px;
            padding:14px;
          "
        >
          👤 ${safeName}
        </button>
      `;
          })
          .join("");

        container.querySelectorAll("[data-account-id]").forEach((button) => {
          button.addEventListener("click", () => {
            selectAccount(button.dataset.accountId);
          });
        });
      }

      /* =====================================
   ADMIN ACCOUNT MANAGEMENT - SETTINGS
===================================== */

      /* =====================================
   BACKUP & RESTORE (ADMIN)
===================================== */

      const BACKUP_FORMAT = "money-log-backup";
      const BACKUP_COLLECTIONS = ["transactions", "rooms", "roomBills"];
      // Không sao lưu appLock: tránh để mã băm mật khẩu nằm trong file.
      const BACKUP_SETTINGS = [
        "categories",
        "banks",
        "preferences",
        "roomRentConfig",
        "recurring",
      ];
      let backupBusy = false;

      function canUseBackup() {
        return (
          Boolean(db) &&
          isAppUnlocked &&
          Boolean(currentAccountId) &&
          currentAccountRole === "admin"
        );
      }

      function renderBackupAccountOptions() {
        const select = document.getElementById("backupAccountSelect");
        if (!select) return;

        // Mỗi lần mở Settings (kể cả sau khi login), "Đến ngày" là hôm nay.
        document.getElementById("trashTo").value = getToday();

        const trashSelect = document.getElementById("trashAccount");
        const trashSelected = trashSelect.value;
        trashSelect.innerHTML = accounts
          .map(
            (account) =>
              `<option value="${escapeHtml(account.id)}">${escapeHtml(account.name || "Tài khoản chưa đặt tên")}</option>`,
          )
          .join("");
        if (accounts.some((account) => account.id === trashSelected))
          trashSelect.value = trashSelected;

        const selected = select.value;
        select.innerHTML = accounts
          .map(
            (account) =>
              `<option value="${escapeHtml(account.id)}">${escapeHtml(account.name || "Tài khoản chưa đặt tên")}</option>`,
          )
          .join("");

        if (accounts.some((account) => account.id === selected))
          select.value = selected;
        renderTrashTool();
        if (!trashToolLoaded) void window.loadTrashTool();
      }

      // Firestore Timestamp không tự ghi được ra JSON nên cần đổi qua lại.
      function encodeBackupValue(value) {
        if (value instanceof Timestamp)
          return { __timestamp: [value.seconds, value.nanoseconds] };
        if (Array.isArray(value)) return value.map(encodeBackupValue);
        if (value && typeof value === "object") {
          return Object.fromEntries(
            Object.entries(value).map(([key, item]) => [
              key,
              encodeBackupValue(item),
            ]),
          );
        }
        return value;
      }

      function decodeBackupValue(value) {
        if (Array.isArray(value)) return value.map(decodeBackupValue);
        if (value && typeof value === "object") {
          if (Array.isArray(value.__timestamp))
            return new Timestamp(value.__timestamp[0], value.__timestamp[1]);
          return Object.fromEntries(
            Object.entries(value).map(([key, item]) => [
              key,
              decodeBackupValue(item),
            ]),
          );
        }
        return value;
      }

      function setBackupMessage(text) {
        document.getElementById("backupMessage").textContent = text;
      }

      window.backupAccountData = async function () {
        if (!canUseBackup() || backupBusy) return;

        const account = accounts.find(
          (item) =>
            item.id === document.getElementById("backupAccountSelect").value,
        );
        if (!account) return;

        backupBusy = true;
        setBackupMessage("Đang sao lưu...");

        try {
          const backup = {
            format: BACKUP_FORMAT,
            version: 1,
            createdAt: new Date().toISOString(),
            accountId: account.id,
            accountName: account.name || "Tài khoản",
            collections: {},
            settings: {},
          };

          // Đọc thẳng từ server để không tạo ra file rỗng khi mất mạng.
          for (const name of BACKUP_COLLECTIONS) {
            const snapshot = await getDocsFromServer(
              collection(db, "accounts", account.id, name),
            );
            backup.collections[name] = snapshot.docs.map((item) => ({
              id: item.id,
              data: encodeBackupValue(item.data()),
            }));
          }

          const settingsSnapshot = await getDocsFromServer(
            collection(db, "accounts", account.id, "settings"),
          );
          settingsSnapshot.docs.forEach((item) => {
            if (BACKUP_SETTINGS.includes(item.id))
              backup.settings[item.id] = encodeBackupValue(item.data());
          });

          if (!canUseBackup()) return;

          const url = URL.createObjectURL(
            new Blob([JSON.stringify(backup, null, 2)], {
              type: "application/json",
            }),
          );
          const link = document.createElement("a");
          link.href = url;
          link.download =
            "moneylog-backup-" +
            backup.accountName.replace(/[^\p{L}\p{N}]+/gu, "-") +
            "-" +
            getToday() +
            ".json";
          document.body.appendChild(link);
          link.click();
          link.remove();
          setTimeout(() => URL.revokeObjectURL(url), 1000);

          setBackupMessage("Đã tạo file sao lưu: " + describeBackup(backup));

          // Ghi lại ngày sao lưu để nhắc lần sau
          account.lastBackupAt = { toMillis: () => Date.now() };
          renderBackupReminder();
          void updateDoc(doc(db, "accounts", account.id), {
            lastBackupAt: serverTimestamp(),
          }).catch((error) => console.error("Last backup error:", error));
        } catch (error) {
          console.error("Backup error:", error);
          setBackupMessage("Không thể sao lưu. " + (error.message || ""));
        } finally {
          backupBusy = false;
        }
      };

      function describeBackup(backup) {
        const count = (name) => backup.collections[name].length;
        return (
          count("transactions") +
          " giao dịch, " +
          count("rooms") +
          " phòng, " +
          count("roomBills") +
          " hóa đơn."
        );
      }

      function parseBackupFile(text) {
        const backup = JSON.parse(text);
        const isObject = (value) =>
          Boolean(value) && typeof value === "object" && !Array.isArray(value);
        const isItem = (item) =>
          isObject(item) &&
          typeof item.id === "string" &&
          item.id !== "" &&
          !item.id.includes("/") &&
          isObject(item.data);

        const valid =
          backup?.format === BACKUP_FORMAT &&
          backup.version === 1 &&
          isObject(backup.settings) &&
          BACKUP_COLLECTIONS.every(
            (name) =>
              Array.isArray(backup.collections?.[name]) &&
              backup.collections[name].every(isItem),
          );

        if (!valid)
          throw new Error("File này không phải file sao lưu Sổ thu chi hợp lệ.");

        return backup;
      }

      window.restoreAccountData = async function (input) {
        const file = input.files?.[0];
        input.value = "";

        if (!file || !canUseBackup() || backupBusy) return;

        const account = accounts.find(
          (item) =>
            item.id === document.getElementById("backupAccountSelect").value,
        );
        if (!account) return;

        backupBusy = true;

        try {
          const backup = parseBackupFile(await file.text());
          const targetName = account.name || "Tài khoản";

          const confirmed = await window.showAppDialog({
            title: "Khôi phục dữ liệu?",
            message:
              "File của tài khoản: " +
              backup.accountName +
              "\nNgày sao lưu: " +
              new Date(backup.createdAt).toLocaleString("vi-VN") +
              "\nNội dung: " +
              describeBackup(backup) +
              "\n\nKhôi phục vào tài khoản: " +
              targetName +
              (account.id === backup.accountId
                ? ""
                : "\n\n⚠️ CHÚ Ý: file này được sao lưu từ một tài khoản KHÁC.") +
              "\n\nDữ liệu trùng sẽ bị ghi đè bằng bản trong file. Dữ liệu thêm sau ngày sao lưu vẫn được giữ.",
            type: "warning",
            confirm: true,
            confirmText: "Khôi phục",
            cancelText: "Hủy",
          });

          if (!confirmed || !canUseBackup()) return;

          setBackupMessage("Đang khôi phục...");

          const writes = [];

          BACKUP_COLLECTIONS.forEach((name) => {
            backup.collections[name].forEach((item) => {
              writes.push([
                doc(db, "accounts", account.id, name, item.id),
                item.data,
              ]);
            });
          });

          BACKUP_SETTINGS.forEach((name) => {
            if (backup.settings[name])
              writes.push([
                doc(db, "accounts", account.id, "settings", name),
                backup.settings[name],
              ]);
          });

          // Firestore batch tối đa 500 writes.
          for (let i = 0; i < writes.length; i += 400) {
            const batch = writeBatch(db);
            writes
              .slice(i, i + 400)
              .forEach(([ref, data]) =>
                batch.set(ref, decodeBackupValue(data)),
              );
            await batch.commit();
          }

          if (account.id === currentAccountId) {
            await loadAccountCategories();
            await loadAccountBanks();
            refreshCategoryUI();
            renderCategorySettings();
            await loadSharedDateFilter();
            await loadRoomRentData();
            renderEverything();
          }

          setBackupMessage(
            "Đã khôi phục vào " + targetName + ": " + describeBackup(backup),
          );
        } catch (error) {
          console.error("Restore error:", error);
          setBackupMessage("Không thể khôi phục. " + (error.message || ""));
        } finally {
          backupBusy = false;
        }
      };

      /* =====================================
   ADMIN: XÓA GIAO DỊCH CỦA USER (THÙNG RÁC)
===================================== */

      let trashToolItems = [];
      let trashToolSelected = new Set();
      let trashToolLoaded = null; // { accountId, accountName, view }
      let trashToolBusy = false;
      let trashLoadSeq = 0; // bỏ kết quả của lần tải cũ khi đổi Account liên tục

      const trashEl = (id) => document.getElementById(id);

      function clearTrashTool(message = "") {
        trashLoadSeq++;
        trashToolItems = [];
        trashToolSelected = new Set();
        trashToolLoaded = null;
        bulkEdits = new Map();
        bulkLimit = BULK_PAGE;
        if (trashEl("bulkColumn")) trashEl("bulkColumn").innerHTML = "";
        if (trashEl("bulkStatus")) updateBulkBar();
        if (trashEl("trashPassword")) trashEl("trashPassword").value = "";
        renderTrashTool();
        setTrashMessage(message);
      }

      function setTrashMessage(text) {
        const element = trashEl("trashMessage");
        if (element) element.textContent = text;
      }

      function getTrashFiltered() {
        if (isRoomView()) return getRoomFiltered();
        if (trashToolLoaded?.view === "roomTrash") return trashToolItems;
        const from = trashEl("trashFrom").value;
        const to = trashEl("trashTo").value;
        const type = trashEl("trashType").value;
        const keyword = trashEl("trashKeyword").value.trim().toLowerCase();

        return trashToolItems.filter(({ data }) => {
          const date = String(data.date || "");
          if (from && date < from) return false;
          if (to && date > to) return false;
          if (type !== "all" && data.type !== type) return false;
          const source = trashEl("trashSource").value;
          if (source !== "all") {
            const sides =
              data.type === "transfer" ? ["source", "to"] : ["source"];
            if (
              !sides.some((col) => {
                const value = bulkValue(data, col);
                return source === "bank"
                  ? value.startsWith("bank")
                  : value === source;
              })
            )
              return false;
          }
          const category = trashEl("trashCategory").value;
          if (category !== "all" && data.category !== category) return false;
          return (
            !keyword ||
            `${data.note || ""} ${data.category || ""}`
              .toLowerCase()
              .includes(keyword)
          );
        });
      }

      function getTrashTypeLabel(type) {
        return type === "transfer"
          ? "Chuyển tiền"
          : type === "expense"
            ? "Chi"
            : "Thu";
      }

      function renderTrashTool() {
        const list = trashEl("trashList");
        if (!list) return;

        const inTrash = isTrashView(trashToolLoaded?.view);
        const rooms = trashEl("trashView").value === "rooms";
        const roomTrash = trashEl("trashView").value === "roomTrash";
        document
          .querySelectorAll(".tx-filter")
          .forEach((el) => (el.style.display = rooms || roomTrash ? "none" : ""));
        document
          .querySelectorAll(".room-filter")
          .forEach((el) => (el.style.display = rooms ? "" : "none"));
        trashEl("trashSource").closest(".field").style.display = roomTrash ? "none" : "";
        const isTable = Boolean(trashToolLoaded) && !inTrash;
        trashEl("bulkTool").style.display = isTable ? "" : "none";
        if (isTable) {
          list.innerHTML = "";
          renderBulkTable();
          updateTrashActions();
          return;
        }
        trashEl("bulkTable").innerHTML = "";
        const items = trashToolLoaded ? getTrashFiltered() : [];

        list.innerHTML = items
          .map((item) => {
            const data = item.data;
            if (item.kind) {
              const label =
                item.kind === "room"
                  ? `Phòng ${data.name || ""}`
                  : `Hóa đơn ${data.roomName || ""} · ${data.month || ""}`;
              const when = item.deletedAt?.toDate?.().toLocaleString("vi-VN") || "";
              return `
        <label class="trash-row">
          <input type="checkbox" data-trash-id="${escapeHtml(item.id)}" ${trashToolSelected.has(item.id) ? "checked" : ""} />
          <span class="trash-info">${escapeHtml(label)}<div class="trash-meta">Xóa bởi ${escapeHtml(item.deletedByName || "Admin")} ${escapeHtml(when)}</div></span>
          <strong>${item.kind === "roomBill" ? formatMoney(data.total) : ""}</strong>
        </label>`;
            }
            const source =
              data.type === "transfer"
                ? getSourceLabel(data.fromSource, data.fromBankId) +
                  " → " +
                  getSourceLabel(data.toSource, data.toBankId)
                : getSourceLabel(data.source, data.bankId);
            const detail = [
              formatDate(data.date),
              getTrashTypeLabel(data.type),
              data.borrower,
              data.category,
              source,
              data.note,
            ]
              .filter(Boolean)
              .join(" · ");
            const deletedAt =
              item.deletedAt?.toDate?.().toLocaleString("vi-VN") || "";
            const deletedInfo = inTrash
              ? `<div class="trash-meta">Xóa bởi ${escapeHtml(item.deletedByName || "Admin")} ${escapeHtml(deletedAt)}</div>`
              : "";

            return `
        <label class="trash-row">
          <input type="checkbox" data-trash-id="${escapeHtml(item.id)}" ${trashToolSelected.has(item.id) ? "checked" : ""} />
          <span class="trash-info">${escapeHtml(detail)}${deletedInfo}</span>
          <strong>${formatMoney(data.amount)}</strong>
        </label>`;
          })
          .join("");

        if (trashToolLoaded && !items.length)
          list.innerHTML = `<div class="empty-state">${roomTrash ? "Thùng rác tiền phòng đang trống." : "Không có giao dịch phù hợp."}</div>`;

        list.querySelectorAll("[data-trash-id]").forEach((box) => {
          box.addEventListener("change", () => {
            if (box.checked) trashToolSelected.add(box.dataset.trashId);
            else trashToolSelected.delete(box.dataset.trashId);
            updateTrashActions();
          });
        });

        updateTrashActions();
      }

      function updateTrashActions() {
        const inTrash = isTrashView(trashToolLoaded?.view);
        const count = trashToolSelected.size;

        trashEl("trashActions").style.display = trashToolLoaded ? "" : "none";
        trashEl("trashCount").textContent = "Đã chọn " + count;
        trashEl("trashDeleteBtn").textContent = inTrash
          ? "Xóa vĩnh viễn"
          : "🗑️ Chuyển vào thùng rác";
        trashEl("trashRestoreBtn").style.display = inTrash ? "" : "none";
        trashEl("trashDeleteBtn").disabled =
          !count || trashToolBusy || bulkEdits.size > 0;
        trashEl("trashRestoreBtn").disabled = !count || trashToolBusy;
      }

      // Đổi bộ lọc thì bỏ chọn, để không xóa nhầm dòng đang bị ẩn.
      window.filterTrashTool = function () {
        trashToolSelected = new Set();
        renderTrashTool();
      };

      window.selectAllTrashTool = function () {
        const items = getTrashFiltered();
        const allSelected =
          items.length && items.every((item) => trashToolSelected.has(item.id));
        trashToolSelected = new Set(
          allSelected ? [] : items.map((item) => item.id),
        );
        renderTrashTool();
      };

      // Tên người đang thao tác: Admin đang xem tài khoản khác thì vẫn ghi tên Admin
      function actorName() {
        if (!isAdminViewing()) return currentAccountName;
        return accounts.find((item) => item.id === adminSessionId)?.name || "Admin";
      }

      const isTrashView = (view) => view === "trash" || view === "roomTrash";
      const ROOM_KINDS = { room: "rooms", roomBill: "roomBills" };

      // Phòng và hóa đơn vào chung "trash", phân biệt bằng kind
      async function moveRoomDocsToTrash(accountId, kind, docs) {
        const deletedByName = actorName();
        for (let i = 0; i < docs.length; i += 200) {
          const batch = writeBatch(db);
          docs.slice(i, i + 200).forEach(({ id, data }) => {
            batch.set(
              doc(db, "accounts", accountId, "trash", `${kind}_${id}_${Date.now()}`),
              { kind, originalId: id, data, deletedAt: serverTimestamp(), deletedByName },
            );
            batch.delete(doc(db, "accounts", accountId, ROOM_KINDS[kind], id));
          });
          await batch.commit();
        }
        if (docs.length) await notifyRoomDeletion(kind, docs);
      }

      // Chỉ báo khi người dùng tự xóa, Admin thao tác thì không
      async function notifyRoomDeletion(kind, docs) {
        if (currentAccountRole === "admin" || isAdminViewing()) return;
        const sum = (key) =>
          docs.reduce((total, { data }) => total + Number(data[key] || 0), 0);
        try {
          await addDoc(collection(db, "notifications"), {
            type: kind === "room" ? "room_deleted" : "bill_deleted",
            accountId: currentAccountId,
            accountName: currentAccountName || "Tài khoản",
            roomName: docs[0].data.roomName || docs[0].data.name || "",
            months: docs.map(({ data }) => data.month).filter(Boolean).sort(),
            count: docs.length,
            amount: sum("total"),
            paidAmount: sum("paidAmount"),
            read: false,
            createdAt: serverTimestamp(),
          });
        } catch (error) {
          // Đã xóa xong, lỗi thông báo không được làm hỏng thao tác
          console.error("Create admin notification error:", error);
        }
      }

      // Không ghi đè dữ liệu đã tạo lại sau khi xóa. Trả về số mục khôi phục được.
      async function restoreRoomTrash(accountId, items) {
        const trash = await fetchTrashItems(accountId, "roomTrash");
        const ref = (name, id) => doc(db, "accounts", accountId, name, id);
        let restored = 0;

        for (const item of items) {
          const liveRef = ref(ROOM_KINDS[item.kind], item.originalId);
          if ((await getDoc(liveRef)).exists()) continue;

          const batch = writeBatch(db);
          // Hóa đơn của phòng đã xóa thì khôi phục luôn phòng
          if (item.kind === "roomBill" && item.data.roomId) {
            const roomRef = ref("rooms", item.data.roomId);
            const room = trash.find(
              (entry) => entry.kind === "room" && entry.originalId === item.data.roomId,
            );
            if (room && !(await getDoc(roomRef)).exists()) {
              batch.set(roomRef, room.data);
              batch.delete(ref("trash", room.id));
            }
          }
          batch.set(liveRef, item.data);
          batch.delete(ref("trash", item.id));
          await batch.commit();
          restored++;
        }
        return restored;
      }

      async function runRoomTrashAction(action) {
        const { accountId, accountName, view } = trashToolLoaded;
        const chosen = trashToolItems.filter((item) => trashToolSelected.has(item.id));
        const title =
          action === "restore"
            ? "Khôi phục?"
            : action === "purge"
              ? "Xóa vĩnh viễn?"
              : "Chuyển vào thùng rác?";

        const confirmed = await window.showAppDialog({
          title,
          message:
            "Tài khoản: " +
            accountName +
            "\nSố mục: " +
            chosen.length +
            (action === "purge" ? "\n\nThao tác này không thể hoàn tác." : ""),
          type: action === "restore" ? "warning" : "danger",
          confirm: true,
          confirmText: "Xác nhận",
          cancelText: "Hủy",
        });
        if (!confirmed || !canUseBackup()) return;

        trashToolBusy = true;
        updateTrashActions();
        setTrashMessage("Đang xử lý...");

        let message = "";
        try {
          const ids = new Set(chosen.map((item) => item.id));
          const latest = (await fetchTrashItems(accountId, view)).filter((item) =>
            ids.has(item.id),
          );

          if (action === "trash") {
            await moveRoomDocsToTrash(accountId, "roomBill", latest);
            bulkUndo = null;
            message = `Đã chuyển ${latest.length} hóa đơn vào thùng rác.`;
          } else if (action === "restore") {
            // Khôi phục phòng trước, hóa đơn sau
            latest.sort((a, b) => (a.kind === "room" ? 0 : 1) - (b.kind === "room" ? 0 : 1));
            const restored = await restoreRoomTrash(accountId, latest);
            message = `Đã khôi phục ${restored} mục.`;
            if (restored < latest.length)
              message += ` Bỏ qua ${latest.length - restored} mục vì đã có dữ liệu trùng.`;
          } else {
            for (let i = 0; i < latest.length; i += 400) {
              const batch = writeBatch(db);
              latest.slice(i, i + 400).forEach((item) =>
                batch.delete(doc(db, "accounts", accountId, "trash", item.id)),
              );
              await batch.commit();
            }
            message = `Đã xóa vĩnh viễn ${latest.length} mục.`;
          }

          if (accountId === currentAccountId) await loadRoomRentData();
        } catch (error) {
          console.error("Room trash action error:", error);
          message = "Có lỗi khi xử lý. " + (error.message || "");
        } finally {
          trashToolBusy = false;
        }

        await window.loadTrashTool(message);
      }

      async function fetchTrashItems(accountId, view) {
        const names = { trash: "trash", roomTrash: "trash", rooms: "roomBills" };
        const snapshot = await getDocsFromServer(
          collection(db, "accounts", accountId, names[view] || "transactions"),
        );

        const items = snapshot.docs.map((item) => {
          const raw = item.data();
          return isTrashView(view)
            ? {
                id: item.id,
                kind: raw.kind,
                originalId: raw.originalId,
                data: raw.data || {},
                deletedAt: raw.deletedAt,
                deletedByName: raw.deletedByName,
              }
            : { id: item.id, data: raw };
        });
        if (!isTrashView(view)) return items;
        return items.filter((item) => Boolean(item.kind) === (view === "roomTrash"));
      }

      window.loadTrashTool = async function (message = "") {
        if (!canUseBackup() || trashToolBusy) return;

        const account = accounts.find(
          (item) => item.id === trashEl("trashAccount").value,
        );
        if (!account) return;

        const view = trashEl("trashView").value;

        clearTrashTool("Đang tải...");
        const seq = trashLoadSeq;

        try {
          let [items, banks, categories] = await Promise.all([
            fetchTrashItems(account.id, view),
            fetchAccountSetting(account.id, "banks"),
            fetchAccountSetting(account.id, "categories"),
          ]);
          if (view === "rooms") {
            const snapshot = await getDocsFromServer(
              collection(db, "accounts", account.id, "rooms"),
            );
            items = roomItems(
              items,
              snapshot.docs.map((room) => ({ id: room.id, data: room.data() })),
            );
          }
          if (seq !== trashLoadSeq || !canUseBackup()) return;

          trashToolItems = items.sort((a, b) =>
            String(b.data.date || "").localeCompare(String(a.data.date || "")),
          );
          if (view === "rooms")
            trashToolItems.sort((a, b) =>
              String(a.data.roomName || "").localeCompare(
                String(b.data.roomName || ""),
                "vi",
                { numeric: true },
              ),
            );
          trashToolLoaded = {
            accountId: account.id,
            accountName: account.name || "Tài khoản",
            view,
            banks,
            categories: normalizeCategories(categories),
          };
          fillBulkFilters();
          setTrashMessage(message);

          // Mặc định: từ giao dịch đầu tiên đến hôm nay. Ô Admin đã tự sửa thì giữ nguyên.
          const firstDate = trashToolItems
            .map((item) => item.data.date)
            .filter(Boolean)
            .sort()[0];
          if (!trashEl("trashFrom").value)
            trashEl("trashFrom").value = firstDate || getToday();
          if (!trashEl("trashTo").value) trashEl("trashTo").value = getToday();
          if (view === "rooms")
            ["roomFrom", "roomTo"].forEach((id) => {
              if (!trashEl(id).value) trashEl(id).value = roomRentCurrentMonth();
            });
        } catch (error) {
          console.error("Load trash tool error:", error);
          if (seq !== trashLoadSeq) return;
          setTrashMessage("Không thể tải dữ liệu. " + (error.message || ""));
        }

        renderTrashTool();
      };

      // action: "trash" (vào thùng rác) | "restore" | "purge" (xóa vĩnh viễn)
      window.runTrashAction = async function (button) {
        if (
          !canUseBackup() ||
          trashToolBusy ||
          !trashToolLoaded ||
          !trashToolSelected.size
        )
          return;

        const { accountId, accountName, view } = trashToolLoaded;
        const action =
          button === "restore"
            ? "restore"
            : isTrashView(view)
              ? "purge"
              : "trash";
        const chosen = trashToolItems.filter((item) =>
          trashToolSelected.has(item.id),
        );

        if (action !== "restore") {
          const password = trashEl("trashPassword").value;
          if (
            !password ||
            (await hashPassword(password)) !== lockPasswordHash
          ) {
            setTrashMessage("Mật khẩu khóa ứng dụng của Admin không đúng.");
            return;
          }
        }

        if (view === "rooms" || view === "roomTrash") {
          await runRoomTrashAction(action);
          return;
        }

        const total = (type) =>
          formatMoney(
            chosen
              .filter((item) => item.data.type === type)
              .reduce((sum, item) => sum + Number(item.data.amount || 0), 0),
          );
        const title = {
          trash: "Chuyển vào thùng rác?",
          restore: "Khôi phục giao dịch?",
          purge: "Xóa vĩnh viễn?",
        }[action];

        const confirmed = await window.showAppDialog({
          title,
          message:
            "Tài khoản: " +
            accountName +
            "\nSố giao dịch: " +
            chosen.length +
            "\nTổng Thu: " +
            total("income") +
            "\nTổng Chi: " +
            total("expense") +
            "\nChuyển tiền: " +
            total("transfer") +
            (action === "purge" ? "\n\nThao tác này không thể hoàn tác." : ""),
          type: action === "restore" ? "warning" : "danger",
          confirm: true,
          confirmText: "Xác nhận",
          cancelText: "Hủy",
        });

        if (!confirmed || !canUseBackup()) return;

        trashToolBusy = true;
        updateTrashActions();
        setTrashMessage("Đang xử lý...");

        let done = 0;
        let message = "";

        try {
          // Đọc lại để dùng bản mới nhất và bỏ qua dòng đã bị xóa ở nơi khác.
          const chosenIds = new Set(chosen.map((item) => item.id));
          const latest = (await fetchTrashItems(accountId, view)).filter(
            (item) => chosenIds.has(item.id),
          );

          // Mỗi giao dịch tối đa 2 writes, batch tối đa 500.
          for (let i = 0; i < latest.length; i += 200) {
            const chunk = latest.slice(i, i + 200);
            const batch = writeBatch(db);

            chunk.forEach((item) => {
              const liveRef = doc(
                db,
                "accounts",
                accountId,
                "transactions",
                item.id,
              );
              const trashRef = doc(db, "accounts", accountId, "trash", item.id);

              if (action === "trash") {
                batch.set(trashRef, {
                  data: item.data,
                  deletedAt: serverTimestamp(),
                  deletedByName: actorName(),
                });
                batch.delete(liveRef);
              } else if (action === "restore") {
                batch.set(liveRef, item.data);
                batch.delete(trashRef);
              } else {
                batch.delete(trashRef);
              }
            });

            await batch.commit();
            done += chunk.length;
          }

          message =
            {
              trash: "Đã chuyển vào thùng rác ",
              restore: "Đã khôi phục ",
              purge: "Đã xóa vĩnh viễn ",
            }[action] +
            done +
            " giao dịch.";
        } catch (error) {
          console.error("Trash action error:", error);
          message =
            "Có lỗi sau khi xử lý " +
            done +
            " giao dịch. " +
            (error.message || "");
        } finally {
          trashToolBusy = false;
        }

        await window.loadTrashTool(message);
      };

      window.reloadTrashTool = () => {
        window.resetTrashTool();
        trashEl("trashSource").value = "all";
        trashEl("trashCategory").value = "all";
        ["roomKind", "trashRoomName", "roomStatus"].forEach(
          (id) => (trashEl(id).value = "all"),
        );
        ["roomFrom", "roomTo", "roomKeyword"].forEach(
          (id) => (trashEl(id).value = ""),
        );
        bulkSort = {
          key: trashEl("trashView").value === "rooms" ? "month" : "date",
          dir: -1,
        };
        void window.loadTrashTool();
      };

      window.resetTrashTool = () => {
        trashEl("trashFrom").value = "";
        trashEl("trashTo").value = "";
        bulkUndo = null;
        clearTrashTool();
      };

      /* =====================================
   ADMIN: SỬA GIAO DỊCH HÀNG LOẠT
===================================== */

      const BULK_PAGE = 200;
      let bulkEdits = new Map(); // id -> các trường đã đổi, chưa lưu
      let bulkSort = { key: "date", dir: -1 };
      let bulkLimit = BULK_PAGE;
      let bulkUndo = null; // { accountId, rows: [{ id, before, after }] }

      const BULK_COLUMNS = [
        ["date", "Ngày"],
        ["type", "Loại"],
        ["amount", "Số tiền"],
        ["source", "Nguồn tiền"],
        ["to", "Chuyển đến"],
        ["category", "Danh mục"],
        ["fund", "Quỹ"],
        ["note", "Ghi chú"],
      ];

      /* ----- Tiền phòng trong bảng sửa hàng loạt ----- */

      const ROOM_COLUMNS = [
        ["month", "Tháng"],
        ["room", "Phòng"],
        ["total", "Tổng tiền"],
        ["paid", "Đã thu"],
        ["source", "Nhận vào"],
        ["paidAt", "Ngày giờ thu"],
        ["rent", "Tiền phòng"],
        ["electricityOld", "Điện cũ"],
        ["electricityNew", "Điện mới"],
        ["electricityRate", "Giá điện"],
        ["waterOld", "Nước cũ"],
        ["waterNew", "Nước mới"],
        ["waterRate", "Giá nước"],
        ["garbage", "Rác"],
        ["otherName", "Khoản khác"],
        ["otherAmount", "Tiền khác"],
      ];
      const ROOM_NUMBERS = [
        "rent",
        "electricityOld",
        "electricityNew",
        "electricityRate",
        "waterOld",
        "waterNew",
        "waterRate",
        "garbage",
        "otherAmount",
        "paid",
      ];

      function nowLocalDateTime() {
        const now = new Date();
        return new Date(now - now.getTimezoneOffset() * 60000)
          .toISOString()
          .slice(0, 16);
      }

      const isRoomView = () => trashToolLoaded?.view === "rooms";
      const bulkColumns = () => (isRoomView() ? ROOM_COLUMNS : BULK_COLUMNS);

      function roomPaidSource(data) {
        const paid = Number(data.paidAmount || 0);
        if (!paid) return "none";
        const cash = Number(data.paidCash || 0);
        const bank = Number(data.paidBank || 0);
        if (!cash && !bank) return "unknown";
        if (cash === paid && !bank) return "cash";
        if (bank === paid && !cash) {
          const used = Object.entries(data.paidByBank || {}).filter(
            ([, amount]) => Number(amount) > 0,
          );
          if (!used.length) return "bank";
          if (used.length === 1 && Number(used[0][1]) === paid)
            return "bank:" + used[0][0];
        }
        return "mixed";
      }

      function roomValue(data, col) {
        if (col === "month") return String(data.month || "");
        if (col === "room") return String(data.roomName || "");
        if (col === "total") return Number(data.total || 0);
        if (col === "paid") return Number(data.paidAmount || 0);
        if (col === "source") return roomPaidSource(data);
        if (col === "otherName") return String(data.otherName || "");
        if (col === "paidAt") return String(data.paidAt || "");
        return ROOM_NUMBERS.includes(col) ? Number(data[col] || 0) : null;
      }

      // Dồn toàn bộ số đã thu vào một nguồn
      function roomPaidFields(amount, value) {
        const { source, bankId } = parseSourceValue(value);
        return {
          paidAmount: amount,
          paidCash: source === "cash" ? amount : 0,
          paidBank: source === "bank" ? amount : 0,
          paidByBank: bankId && amount ? { [bankId]: amount } : {},
        };
      }

      // Trả về các trường cần đổi, hoặc null nếu dòng này không nhận được giá trị
      function roomPatch(data, col, value) {
        if (col === "source") {
          if (["none", "unknown", "mixed"].includes(value)) return null;
          // Chưa thu mà chọn nguồn = thu đủ vào nguồn đó
          const amount = Number(data.paidAmount || 0) || Number(data.total || 0);
          return amount ? roomPaidFields(amount, value) : null;
        }
        if (col === "paid") {
          const source = roomPaidSource(data);
          if (source === "mixed") return null;
          if (source === "unknown") return { paidAmount: value };
          return roomPaidFields(value, source === "none" ? "cash" : source);
        }
        if (col === "otherName") return { otherName: value };
        // Chỉ hóa đơn đã thu tiền mới có ngày giờ thu
        if (col === "paidAt")
          return Number(data.paidAmount || 0) ? { paidAt: value } : null;

        const next = { ...data, [col]: value };
        const number = (key) => Number(next[key] || 0);
        const usage = (kind) =>
          Math.max(0, number(kind + "New") - number(kind + "Old"));
        const patch = { [col]: value };
        ["electricity", "water"].forEach((kind) => {
          if (!col.startsWith(kind)) return;
          patch[kind + "Usage"] = next[kind + "Usage"] = usage(kind);
          patch[kind + "Amount"] = next[kind + "Amount"] =
            usage(kind) * number(kind + "Rate");
        });
        patch.total = [
          "electricityAmount",
          "waterAmount",
          "rent",
          "garbage",
          "otherAmount",
        ].reduce((sum, key) => sum + number(key), 0);
        return patch;
      }

      const roomInvalid = (data) =>
        Number(data.electricityNew || 0) < Number(data.electricityOld || 0) ||
        Number(data.waterNew || 0) < Number(data.waterOld || 0) ||
        Number(data.paidAmount || 0) > Number(data.total || 0);

      // Lấy hóa đơn của Account; hóa đơn cũ đánh dấu "đã thu" theo phòng được quy đổi
      function roomItems(bills, rooms) {
        const byId = new Map(rooms.map((room) => [room.id, room.data]));
        return bills.map(({ id, data }) => {
          const room = byId.get(data.roomId);
          const legacy =
            data.paidAmount == null &&
            Array.isArray(room?.paidMonths) &&
            room.paidMonths.includes(data.month);
          return {
            id,
            data: {
              ...data,
              type: data.type || room?.type || "room",
              paidAmount: legacy
                ? Number(data.total || 0)
                : Number(data.paidAmount || 0),
            },
            raw: data,
          };
        });
      }

      function getRoomFiltered() {
        const value = (id) => trashEl(id).value;
        const from = value("roomFrom");
        const to = value("roomTo");
        const type = value("roomKind");
        const name = value("trashRoomName");
        const status = value("roomStatus");
        const keyword = value("roomKeyword").trim().toLowerCase();
        const source = value("trashSource");
        // Hóa đơn thu từ nhiều nguồn vẫn hiện nếu có tiền ở nguồn đang lọc
        const hasSource = (data) => {
          if (source === "all") return true;
          const { source: kind, bankId } = parseSourceValue(source);
          if (kind === "cash") return Number(data.paidCash || 0) > 0;
          return bankId
            ? Number(data.paidByBank?.[bankId] || 0) > 0
            : Number(data.paidBank || 0) > 0;
        };

        return trashToolItems.filter(({ data }) => {
          const month = String(data.month || "");
          const paid = Number(data.paidAmount || 0);
          const state = !paid
            ? "unpaid"
            : paid >= Number(data.total || 0)
              ? "paid"
              : "partial";
          return (
            hasSource(data) &&
            (!from || month >= from) &&
            (!to || month <= to) &&
            (type === "all" || data.type === type) &&
            (name === "all" || data.roomName === name) &&
            (status === "all" || state === status) &&
            (!keyword ||
              `${data.roomName || ""} ${data.otherName || ""}`
                .toLowerCase()
                .includes(keyword))
          );
        });
      }

      async function fetchAccountSetting(accountId, name) {
        const snapshot = await getDoc(
          doc(db, "accounts", accountId, "settings", name),
        );
        const list = snapshot.exists() ? snapshot.data()[name] : [];
        return Array.isArray(list) ? list : [];
      }

      // Giá trị của một ô. null = loại giao dịch này không có cột đó.
      function bulkValue(data, col) {
        if (isRoomView()) return roomValue(data, col);
        const transfer = data.type === "transfer";
        if (col === "date") return String(data.date || "");
        if (col === "type") return String(data.type || "income");
        if (col === "amount") return Number(data.amount || 0);
        if (col === "note") return String(data.note || "");
        if (col === "source" && ["loan", "none"].includes(data.fromSource))
          return null;
        if (col === "to" && data.toSource === "loan") return null;
        if (col === "source")
          return transfer
            ? sourceValue(data.fromSource, data.fromBankId)
            : sourceValue(data.source, data.bankId);
        if (col === "to")
          return transfer
            ? sourceValue(data.toSource || "bank", data.toBankId)
            : null;
        if (col === "category")
          return data.type === "expense" ? String(data.category || "") : null;
        if (col === "fund") {
          if (transfer) return null;
          const value = data.type === "income" ? data.incomeKind : data.fundType;
          return value === "rent" ? "rent" : "personal";
        }
        return null;
      }

      function bulkPatch(data, col, value) {
        const transfer = data.type === "transfer";
        if (col === "source" || col === "to") {
          const { source, bankId } = parseSourceValue(value);
          if (!transfer) return { source, bankId };
          return col === "to"
            ? { toSource: source, toBankId: bankId }
            : { fromSource: source, fromBankId: bankId };
        }
        if (col === "fund")
          return data.type === "income"
            ? {
                incomeKind: value === "rent" ? "rent" : "normal",
                fundType: value,
              }
            : { fundType: value };
        return { [col]: value };
      }

      const bulkMerged = (item) => ({ ...item.data, ...bulkEdits.get(item.id) });

      const bulkBankName = (id) =>
        trashToolLoaded?.banks.find((bank) => bank.id === id)?.name || "";

      function bulkSourceLabel(value) {
        if (value === "none") return "Chưa thu";
        if (value === "mixed") return "Nhiều nguồn";
        if (value === "unknown") return "Chưa rõ";
        const { source, bankId } = parseSourceValue(value);
        if (source !== "bank") return "Tiền mặt";
        if (bankId) return bulkBankName(bankId) || "Ngân hàng";
        return trashToolLoaded?.banks.length ? "Chưa phân loại" : "Ngân hàng";
      }

      // Danh sách lựa chọn của một cột; current luôn có mặt để không bị đổi ngầm.
      function bulkOptions(col, current) {
        let options = [];
        if (col === "source" || col === "to") {
          const banks = trashToolLoaded.banks.filter((bank) => !bank.hidden);
          options = [
            "cash",
            ...(banks.length
              ? banks.map((bank) => "bank:" + bank.id)
              : ["bank"]),
          ].map((value) => [value, bulkSourceLabel(value)]);
          if (current && !options.some(([value]) => value === current))
            options.push([current, bulkSourceLabel(current)]);
        } else if (col === "category") {
          options = trashToolLoaded.categories.map(({ name }) => [name, name]);
          if (
            current != null &&
            !options.some(([value]) => value === current)
          )
            options.unshift([current, current || "—"]);
        } else if (col === "fund") {
          options = [
            ["personal", "Cá nhân"],
            ["rent", "Tiền trọ"],
          ];
        }
        return options;
      }

      const bulkOptionsHtml = (options, current) =>
        options
          .map(
            ([value, label]) =>
              `<option value="${escapeHtml(value)}"${value === current ? " selected" : ""}>${escapeHtml(label)}</option>`,
          )
          .join("");

      const monthLabel = (month) => month.split("-").reverse().join("/");

      // Danh sách tháng có hóa đơn, kèm tháng hiện tại và tháng đang chọn
      function fillRoomMonths() {
        ["roomFrom", "roomTo"].forEach((id) => {
          const select = trashEl(id);
          const current = select.value;
          const months = new Set(
            trashToolItems.map(({ data }) => data.month).filter(Boolean),
          );
          months.add(roomRentCurrentMonth());
          if (current) months.add(current);
          select.innerHTML = bulkOptionsHtml(
            [...months]
              .sort()
              .reverse()
              .map((month) => [month, monthLabel(month)]),
            current,
          );
          select.value = current;
        });
      }

      function fillBulkFilters() {
        if (trashToolLoaded.view === "rooms") fillRoomMonths();
        const fill = (id, options) => {
          const select = trashEl(id);
          const current = select.value;
          select.innerHTML = bulkOptionsHtml(
            [["all", "Tất cả"], ...options],
            current,
          );
          if (select.selectedIndex < 0) select.value = "all";
        };
        const { banks, categories } = trashToolLoaded;
        fill(
          "trashRoomName",
          [...new Set(trashToolItems.map(({ data }) => data.roomName))]
            .filter(Boolean)
            .sort((a, b) => a.localeCompare(b, "vi", { numeric: true }))
            .map((name) => [name, name]),
        );
        fill("trashSource", [
          ["cash", "Tiền mặt"],
          ["bank", "Tất cả ngân hàng"],
          ...banks.map((bank) => ["bank:" + bank.id, bank.name]),
        ]);
        fill(
          "trashCategory",
          categories.map(({ name }) => [name, name]),
        );
      }

      // Lọc và sắp xếp theo dữ liệu đã lưu, để dòng đang sửa không nhảy chỗ.
      function bulkRows() {
        const { key, dir } = bulkSort;
        const text = (data) => {
          const value = bulkValue(data, key);
          if (value == null) return "";
          if (key === "source" || key === "to") return bulkSourceLabel(value);
          if (key === "type") return getTrashTypeLabel(value);
          return value;
        };
        return getTrashFiltered().sort((a, b) => {
          const x = text(a.data);
          const y = text(b.data);
          return (
            dir *
            (typeof x === "number" && typeof y === "number"
              ? x - y
              : String(x).localeCompare(String(y), "vi", { numeric: true }))
          );
        });
      }

      const READONLY = ["type", "month", "room", "total"];

      function readonlyText(data, col) {
        const value = bulkValue(data, col);
        if (col === "type") return getTrashTypeLabel(value);
        if (col === "total") return formatMoneyInput(value);
        if (col === "month") return escapeHtml(monthLabel(value));
        return escapeHtml(value);
      }

      const isNumberColumn = (col) =>
        col === "amount" || (isRoomView() && ROOM_NUMBERS.includes(col));

      function bulkCellHtml(item, data, col) {
        const value = bulkValue(data, col);
        if (value === null) return `<td class="bulk-na">—</td>`;
        const changed = value !== bulkValue(item.data, col);
        if (READONLY.includes(col))
          return `<td data-ro="${col}"${changed ? ' class="is-changed"' : ""}>${readonlyText(data, col)}</td>`;
        const attrs = `data-input aria-label="${bulkColumns().find(([key]) => key === col)[1]}"`;
        const control =
          col === "paidAt"
            ? `<input type="datetime-local" ${attrs} value="${escapeHtml(value)}">`
            : col === "date"
            ? `<input type="date" ${attrs} value="${escapeHtml(value)}">`
            : isNumberColumn(col)
              ? `<input type="text" inputmode="numeric" ${attrs} value="${escapeHtml(formatMoneyInput(value))}">`
              : col === "note" || col === "otherName"
                ? `<input type="text" ${attrs} value="${escapeHtml(value)}">`
                : `<select ${attrs}>${bulkOptionsHtml(bulkOptions(col, value), value)}</select>`;
        return `<td data-col="${col}"${changed ? ' class="is-changed"' : ""}>${control}</td>`;
      }

      const bulkInvalid = (data) =>
        isRoomView()
          ? roomInvalid(data)
          : data.type === "transfer" &&
            bulkValue(data, "source") === bulkValue(data, "to");

      function bulkRowHtml(item) {
        const data = bulkMerged(item);
        const invalid = bulkEdits.has(item.id) && bulkInvalid(data);
        return `<tr data-row="${escapeHtml(item.id)}"${invalid ? ' class="is-invalid"' : ""}>
          <td><input type="checkbox" data-check aria-label="Chọn dòng"${trashToolSelected.has(item.id) ? " checked" : ""}></td>
          ${bulkColumns().map(([col]) => bulkCellHtml(item, data, col)).join("")}
        </tr>`;
      }

      function renderBulkTable() {
        const table = trashEl("bulkTable");
        const scroll = trashEl("bulkScroll");
        const { scrollTop, scrollLeft } = scroll;
        const rows = bulkRows();

        table.innerHTML = `<thead><tr>
            <th data-all title="Chọn / bỏ tất cả">✓</th>
            ${bulkColumns().map(
              ([key, label]) =>
                `<th data-sort="${key}">${label}${bulkSort.key === key ? (bulkSort.dir > 0 ? " ▲" : " ▼") : ""}</th>`,
            ).join("")}
          </tr></thead>
          <tbody>${
            rows.slice(0, bulkLimit).map(bulkRowHtml).join("") ||
            `<tr><td colspan="${bulkColumns().length + 1}" class="bulk-na">Không có dòng phù hợp.</td></tr>`
          }</tbody>`;

        scroll.scrollTop = scrollTop;
        scroll.scrollLeft = scrollLeft;
        const rest = rows.length - bulkLimit;
        trashEl("bulkMoreBtn").style.display = rest > 0 ? "" : "none";
        trashEl("bulkMoreBtn").textContent = `Xem thêm (${rest} dòng)`;
        if (!trashEl("bulkColumn").options.length) renderBulkValueInput();
        updateBulkBar();
      }

      function updateBulkBar() {
        const visible = new Set(
          trashToolLoaded && !isTrashView(trashToolLoaded.view)
            ? getTrashFiltered().map((item) => item.id)
            : [],
        );
        const hidden = [...bulkEdits.keys()].filter(
          (id) => !visible.has(id),
        ).length;
        trashEl("bulkStatus").textContent = bulkEdits.size
          ? `${bulkEdits.size} dòng chưa lưu` +
            (hidden ? ` (${hidden} đang bị bộ lọc ẩn)` : "")
          : `${visible.size} dòng`;
        trashEl("bulkSaveBtn").disabled = !bulkEdits.size || trashToolBusy;
        trashEl("bulkDiscardBtn").style.display = bulkEdits.size ? "" : "none";
        trashEl("bulkUndoBtn").style.display =
          bulkUndo && !bulkEdits.size ? "" : "none";
        trashEl("bulkApplyBtn").disabled = !trashToolSelected.size;
        trashEl("bulkApplyBtn").textContent =
          `Áp dụng (${trashToolSelected.size})`;
        // Đang có thay đổi thì không cho đổi Account / chế độ xem để khỏi mất
        ["trashAccount", "trashView"].forEach(
          (id) => (trashEl(id).disabled = bulkEdits.size > 0),
        );
      }

      const stable = (value) =>
        JSON.stringify(
          value && typeof value === "object"
            ? Object.entries(value).sort()
            : (value ?? null),
        );

      // Trả về false nếu dòng này không nhận được giá trị (khác loại, sai định dạng)
      function setBulkCell(item, col, value) {
        const current = bulkMerged(item);
        if (bulkValue(current, col) === null) return false;
        if (col === "amount" && !(Number.isSafeInteger(value) && value > 0))
          return false;
        if (
          isRoomView() &&
          ROOM_NUMBERS.includes(col) &&
          !(Number.isSafeInteger(value) && value >= 0)
        )
          return false;
        if (col === "date" && !value) return false;

        const edit = { ...bulkEdits.get(item.id) };
        if (isRoomView()) {
          const patch = roomPatch(current, col, value);
          if (!patch) return false;
          Object.assign(edit, patch);
          // Bỏ các trường đã trở về giá trị cũ
          Object.keys(edit).forEach((key) => {
            const empty =
              key === "paidByBank"
                ? {}
                : key === "otherName" || key === "paidAt"
                  ? ""
                  : 0;
            if (stable(edit[key]) === stable(item.data[key] ?? empty))
              delete edit[key];
          });
          if (col === "paid" || col === "source") {
            const before = Number(item.data.paidAmount || 0);
            const after = Number(edit.paidAmount ?? before);
            if (after > before) edit.paidAt ||= nowLocalDateTime();
            else if (!after && before) edit.paidAt = "";
            else delete edit.paidAt;
            if (edit.paidAt === String(item.data.paidAt || ""))
              delete edit.paidAt;
          }
          // Hóa đơn cũ đánh dấu "đã thu" theo phòng: ghi rõ số đã thu khi có sửa
          if (
            Object.keys(edit).length &&
            item.raw.paidAmount == null &&
            item.data.paidAmount
          )
            edit.paidAmount ??= item.data.paidAmount;
          if (Object.keys(edit).length) bulkEdits.set(item.id, edit);
          else bulkEdits.delete(item.id);
          return true;
        }
        const patch = bulkPatch(item.data, col, value);
        Object.assign(edit, patch);
        // Trả về đúng giá trị cũ thì coi như không đổi
        if (
          bulkValue({ ...item.data, ...edit }, col) ===
          bulkValue(item.data, col)
        )
          Object.keys(patch).forEach((key) => delete edit[key]);

        if (Object.keys(edit).length) bulkEdits.set(item.id, edit);
        else bulkEdits.delete(item.id);
        return true;
      }

      function applyBulkToIds(ids, col, value) {
        if (trashToolBusy) return;
        let skipped = 0;
        ids.forEach((id) => {
          const item = trashToolItems.find((entry) => entry.id === id);
          if (item && !setBulkCell(item, col, value)) skipped++;
        });
        renderTrashTool();
        setTrashMessage(
          skipped
            ? `Bỏ qua ${skipped} dòng không dùng được giá trị này (khác loại giao dịch, hoặc đã thu từ nhiều nguồn).`
            : "",
        );
      }

      function renderBulkValueInput() {
        const column = trashEl("bulkColumn");
        if (!column.options.length)
          column.innerHTML = bulkOptionsHtml(
            bulkColumns().filter(([key]) => !READONLY.includes(key)),
            "source",
          );
        const col = column.value;
        const box = trashEl("bulkValueBox");
        box.innerHTML = ["source", "to", "category", "fund"].includes(col)
          ? `<select id="bulkNewValue" aria-label="Giá trị mới">${bulkOptionsHtml(bulkOptions(col))}</select>`
          : `<input id="bulkNewValue" aria-label="Giá trị mới" type="${col === "date" ? "date" : col === "paidAt" ? "datetime-local" : "text"}"${isNumberColumn(col) ? ' inputmode="numeric"' : ""}>`;
      }

      window.applyBulkValue = function () {
        if (!trashToolLoaded) return;
        const col = trashEl("bulkColumn").value;
        const raw = trashEl("bulkNewValue").value;
        const value = isNumberColumn(col) ? parseMoneyInput(raw) : raw;
        if (
          (isNumberColumn(col) && !Number.isSafeInteger(value)) ||
          (col === "amount" && !(value > 0)) ||
          ((col === "date" || col === "paidAt") && !value)
        ) {
          setTrashMessage("Giá trị mới không hợp lệ.");
          return;
        }
        applyBulkToIds([...trashToolSelected], col, value);
      };

      window.showMoreBulkRows = function () {
        bulkLimit += BULK_PAGE;
        renderTrashTool();
      };

      window.discardBulkEdits = function () {
        bulkEdits = new Map();
        setTrashMessage("");
        renderTrashTool();
      };

      // Ghi một loạt thay đổi; chỉ ghi dòng còn đúng như lúc mình nhìn thấy
      async function commitBulk(accountId, rows, view) {
        const name = view === "rooms" ? "roomBills" : "transactions";
        const latest = new Map(
          (await fetchTrashItems(accountId, view)).map((item) => [
            item.id,
            item.data,
          ]),
        );
        const ready = rows.filter(
          ({ id, expect }) =>
            latest.has(id) &&
            Object.entries(expect).every(
              ([key, value]) => stable(latest.get(id)[key]) === stable(value),
            ),
        );
        const done = [];
        try {
          for (let i = 0; i < ready.length; i += 400) {
            const chunk = ready.slice(i, i + 400);
            const batch = writeBatch(db);
            chunk.forEach(({ id, write }) =>
              batch.update(
                doc(db, "accounts", accountId, name, id),
                { ...write, updatedAt: serverTimestamp() },
              ),
            );
            await batch.commit();
            done.push(...chunk);
          }
          return { done, skipped: rows.length - ready.length };
        } catch (error) {
          error.done = done;
          throw error;
        }
      }

      const toUndoRow = ({ id, before, write }) => ({
        id,
        before,
        after: write,
      });

      window.saveBulkEdits = async function () {
        if (
          !canUseBackup() ||
          trashToolBusy ||
          !trashToolLoaded ||
          !bulkEdits.size
        )
          return;

        const { accountId, accountName, view } = trashToolLoaded;
        const counts = {};
        const rows = [];

        for (const [id, edit] of bulkEdits) {
          const item = trashToolItems.find((entry) => entry.id === id);
          const data = { ...item.data, ...edit };
          if (bulkInvalid(data)) {
            setTrashMessage(
              view === "rooms"
                ? `Hóa đơn ${data.roomName} - ${data.month}: chỉ số mới nhỏ hơn chỉ số cũ, hoặc đã thu nhiều hơn tổng tiền. Hãy sửa dòng tô đỏ trước.`
                : "Có giao dịch chuyển tiền bị trùng nguồn chuyển và nguồn nhận (ngày " +
                    formatDate(data.date) +
                    "). Hãy sửa dòng tô đỏ trước.",
            );
            return;
          }
          bulkColumns().forEach(([col, label]) => {
            if (bulkValue(data, col) !== bulkValue(item.data, col))
              counts[label] = (counts[label] || 0) + 1;
          });
          const expect = {};
          const before = {};
          // Hóa đơn: so với dữ liệu gốc trên máy chủ, kèm tổng tiền và số đã thu
          const original = item.raw || item.data;
          const checked = Object.keys(edit).concat(
            view === "rooms" ? ["total", "paidAmount"] : [],
          );
          checked.forEach((key) => {
            expect[key] = original[key] ?? null;
          });
          Object.keys(edit).forEach((key) => {
            before[key] = key in original ? original[key] : deleteField();
          });
          rows.push({ id, expect, write: edit, before });
        }

        const confirmed = await window.showAppDialog({
          title: "Lưu thay đổi hàng loạt?",
          message:
            "Tài khoản: " +
            accountName +
            "\nSố dòng: " +
            rows.length +
            "\n" +
            Object.entries(counts)
              .map(([label, count]) => `${label}: ${count} dòng`)
              .join("\n"),
          type: "warning",
          confirm: true,
          confirmText: "Lưu",
          cancelText: "Hủy",
        });
        if (!confirmed || !canUseBackup()) return;

        trashToolBusy = true;
        updateBulkBar();
        setTrashMessage("Đang lưu...");
        let message;
        try {
          const { done, skipped } = await commitBulk(accountId, rows, view);
          bulkUndo = done.length
            ? { accountId, view, rows: done.map(toUndoRow) }
            : null;
          message =
            `Đã cập nhật ${done.length} dòng.` +
            (skipped
              ? ` Bỏ qua ${skipped} dòng vì đã bị sửa hoặc xóa ở nơi khác.`
              : "");
        } catch (error) {
          console.error("Bulk save error:", error);
          const done = error.done || [];
          bulkUndo = done.length
            ? { accountId, view, rows: done.map(toUndoRow) }
            : null;
          message = `Lỗi sau khi lưu ${done.length} dòng. ${error.message || ""}`;
        } finally {
          trashToolBusy = false;
        }
        if (canUseBackup()) await finishBulkWrite(accountId, view, message);
      };

      async function finishBulkWrite(accountId, view, message) {
        // Sửa hóa đơn của chính Account đang mở thì làm mới số liệu tiền phòng
        if (view === "rooms" && accountId === currentAccountId)
          await loadRoomRentData();
        await window.loadTrashTool(message);
      }

      window.undoBulkSave = async function () {
        if (!canUseBackup() || trashToolBusy || !bulkUndo) return;
        const { accountId, view, rows } = bulkUndo;
        const confirmed = await window.showAppDialog({
          title: "Hoàn tác lần lưu vừa rồi?",
          message: `${rows.length} dòng sẽ trở về giá trị cũ.`,
          type: "warning",
          confirm: true,
          confirmText: "Hoàn tác",
          cancelText: "Hủy",
        });
        if (!confirmed || !canUseBackup()) return;

        trashToolBusy = true;
        setTrashMessage("Đang hoàn tác...");
        let message;
        try {
          const { done, skipped } = await commitBulk(
            accountId,
            rows.map(({ id, before, after }) => ({
              id,
              expect: after,
              write: before,
            })),
            view,
          );
          bulkUndo = null;
          message =
            `Đã hoàn tác ${done.length} dòng.` +
            (skipped ? ` Bỏ qua ${skipped} dòng đã bị thay đổi sau đó.` : "");
        } catch (error) {
          console.error("Bulk undo error:", error);
          message = "Không thể hoàn tác hết. " + (error.message || "");
        } finally {
          trashToolBusy = false;
        }
        if (canUseBackup()) await finishBulkWrite(accountId, view, message);
      };

      /* ----- Thao tác trên bảng ----- */
      (() => {
        const table = trashEl("bulkTable");
        const scroll = trashEl("bulkScroll");
        const itemOf = (element) =>
          trashToolItems.find(
            (item) => item.id === element.closest("tr").dataset.row,
          );
        let drag = null; // đang kéo để điền

        trashEl("bulkColumn").addEventListener("change", renderBulkValueInput);

        table.addEventListener("click", (event) => {
          if (event.target.closest("th[data-all]")) {
            window.selectAllTrashTool();
            return;
          }
          const head = event.target.closest("th[data-sort]");
          if (!head) return;
          const key = head.dataset.sort;
          bulkSort = { key, dir: bulkSort.key === key ? -bulkSort.dir : 1 };
          renderTrashTool();
        });

        table.addEventListener("change", (event) => {
          const target = event.target;
          if (target.matches("[data-check]")) {
            const id = target.closest("tr").dataset.row;
            if (target.checked) trashToolSelected.add(id);
            else trashToolSelected.delete(id);
            updateBulkBar();
            updateTrashActions();
            return;
          }
          if (!target.matches("[data-input]") || trashToolBusy) return;
          const cell = target.closest("td");
          const col = cell.dataset.col;
          const item = itemOf(cell);
          const value = isNumberColumn(col)
            ? parseMoneyInput(target.value)
              : col === "note" || col === "otherName"
                ? target.value.trim()
                : target.value;
          const ok = setBulkCell(item, col, value);
          setTrashMessage(ok ? "" : "Giá trị không dùng được, đã giữ giá trị cũ.");
          // Chỉ cập nhật đúng dòng này để không mất vị trí con trỏ
          const data = bulkMerged(item);
          const shown = bulkValue(data, col);
          if (isNumberColumn(col)) target.value = formatMoneyInput(shown);
          else if (!ok) target.value = shown;
          cell.classList.toggle(
            "is-changed",
            shown !== bulkValue(item.data, col),
          );
          // Hóa đơn: cập nhật các ô tính theo (tổng tiền, đã thu, nguồn)
          if (isRoomView()) syncRow(cell.closest("tr"), item, cell);
          cell
            .closest("tr")
            .classList.toggle(
              "is-invalid",
              bulkEdits.has(item.id) && bulkInvalid(data),
            );
          updateBulkBar();
          updateTrashActions();
        });

        // Cập nhật tại chỗ để không mất vị trí con trỏ khi bấm Tab
        function syncRow(row, item, skip) {
          const data = bulkMerged(item);
          bulkColumns().forEach(([col], index) => {
            const td = row.cells[index + 1];
            if (td === skip) return;
            const value = bulkValue(data, col);
            td.classList.toggle(
              "is-changed",
              value !== bulkValue(item.data, col),
            );
            if (READONLY.includes(col)) {
              td.innerHTML = readonlyText(data, col);
              return;
            }
            const input = td.querySelector("[data-input]");
            if (input.tagName === "SELECT")
              input.innerHTML = bulkOptionsHtml(bulkOptions(col, value), value);
            else
              input.value = isNumberColumn(col)
                ? formatMoneyInput(value)
                : value;
          });
        }

        // Nút vuông ở góc ô đang chọn
        const handle = document.createElement("span");
        handle.className = "bulk-handle";
        handle.title = "Kéo để điền; bấm đúp để điền đến cuối";
        table.addEventListener("focusin", (event) => {
          if (event.target.matches("[data-input]"))
            event.target.closest("td").append(handle);
        });

        // Rê chuột (hoặc chạm) vào ô nào thì nút kéo hiện ngay ô đó
        const attachHandle = (event) => {
          if (drag || event.target === handle) return;
          const cell = event.target.closest("td[data-col]");
          if (cell?.querySelector("[data-input]")) cell.append(handle);
        };
        table.addEventListener("pointerover", attachHandle);
        table.addEventListener("pointerdown", attachHandle);

        const rowsInTable = () => [...table.querySelectorAll("tr[data-row]")];

        function paint(clientY) {
          const rows = rowsInTable();
          let end = rows.findIndex(
            (row) => clientY < row.getBoundingClientRect().bottom,
          );
          if (end < 0) end = rows.length - 1;
          drag.end = end;
          rows.forEach((row, i) =>
            row.cells[drag.cellIndex].classList.toggle(
              "is-filling",
              i >= Math.min(drag.start, end) && i <= Math.max(drag.start, end),
            ),
          );
        }

        function fill(cell, start, end) {
          const { cellIndex } = cell;
          const sourceId = cell.parentElement.dataset.row;
          const col = cell.dataset.col;
          const source = bulkValue(bulkMerged(itemOf(cell)), col);
          const ids = rowsInTable()
            .slice(Math.min(start, end), Math.max(start, end) + 1)
            .map((row) => row.dataset.row);
          const before = ids.map((id) => JSON.stringify(bulkEdits.get(id)));
          applyBulkToIds(ids, col, source);
          // Báo kết quả ngay dưới bảng và giữ nút kéo lại ở ô nguồn
          const changed = ids.filter(
            (id, i) => JSON.stringify(bulkEdits.get(id)) !== before[i],
          ).length;
          trashEl("bulkStatus").textContent +=
            ` · Vừa điền ${changed}/${ids.length - 1} dòng`;
          rowsInTable()
            .find((row) => row.dataset.row === sourceId)
            ?.cells[cellIndex].append(handle);
        }

        function autoScroll() {
          if (!drag) return;
          const box = scroll.getBoundingClientRect();
          const step =
            drag.y > Math.min(box.bottom, innerHeight) - 36
              ? 10
              : drag.y < box.top + 60
                ? -10
                : 0;
          if (step && table.isConnected) {
            scroll.scrollTop += step;
            paint(drag.y);
          }
          requestAnimationFrame(autoScroll);
        }

        handle.addEventListener("pointerdown", (event) => {
          if (event.button !== 0 || trashToolBusy) return;
          event.preventDefault(); // không bôi đen chữ khi kéo
          event.stopPropagation();
          document.activeElement?.blur(); // chốt giá trị đang gõ dở
          const input = handle.parentElement.querySelector("[data-input]");
          const cell = input.closest("td");
          const start = rowsInTable().indexOf(cell.parentElement);
          drag = {
            cell,
            cellIndex: cell.cellIndex,
            start,
            end: start,
            y: event.clientY,
          };
          handle.setPointerCapture(event.pointerId);
          requestAnimationFrame(autoScroll);
        });
        handle.addEventListener("pointermove", (event) => {
          if (!drag) return;
          drag.y = event.clientY;
          paint(event.clientY);
        });
        const stop = (apply) => {
          if (!drag) return;
          const { cell, start, end } = drag;
          drag = null;
          table
            .querySelectorAll(".is-filling")
            .forEach((td) => td.classList.remove("is-filling"));
          if (apply && end !== start && cell.isConnected)
            fill(cell, start, end);
        };
        handle.addEventListener("pointerup", () => stop(true));
        handle.addEventListener("pointercancel", () => stop(false));
        handle.addEventListener("dblclick", () => {
          const cell = handle.parentElement;
          const rows = rowsInTable();
          fill(cell, rows.indexOf(cell.parentElement), rows.length - 1);
        });
      })();

      /* =====================================
   ADMIN: CHUYỂN NHANH GIỮA CÁC ACCOUNT
===================================== */

      // Admin đang mở khóa và đang xem Account của người khác
      function isAdminViewing() {
        return Boolean(
          adminSessionId &&
            isAppUnlocked &&
            currentAccountId &&
            currentAccountId !== adminSessionId,
        );
      }

      function setAdminSession(id) {
        adminSessionId = id;
        try {
          if (id) localStorage.setItem(ADMIN_SESSION_KEY, id);
          else localStorage.removeItem(ADMIN_SESSION_KEY);
        } catch (_) {}
      }

      function updateAdminViewBanner() {
        const banner = document.getElementById("adminViewBanner");
        if (!banner) return;
        banner.hidden = !isAdminViewing();
        document.getElementById("adminViewName").textContent =
          currentAccountName;
        if (!isAppUnlocked) closeAccountMenu();
      }

      function closeAccountMenu() {
        const menu = document.getElementById("accountMenu");
        if (menu) menu.hidden = true;
      }

      window.openAccountSwitcher = async function () {
        const menu = document.getElementById("accountMenu");
        const allowed =
          isAppUnlocked &&
          (currentAccountRole === "admin" || isAdminViewing());
        if (!db || !allowed || !menu.hidden) {
          closeAccountMenu();
          return;
        }

        // Hiện ngay danh sách đã có, rồi cập nhật lại ở nền
        const hadAccounts = accounts.length > 0;
        if (hadAccounts) {
          renderAccountMenu(menu);
          menu.hidden = false;
        }

        await loadAccounts();
        if (!isAppUnlocked || (hadAccounts && menu.hidden)) return;

        renderAccountMenu(menu);
        menu.hidden = false;
      };

      function renderAccountMenu(menu) {
        menu.innerHTML = accounts
          .map(
            (account) => `
              <button type="button" data-switch="${escapeHtml(account.id)}"
                ${account.id === currentAccountId ? 'aria-current="true"' : ""}>
                <span>${escapeHtml(account.name || "Tài khoản")}</span>
                <small>${account.id === currentAccountId ? "✓ Đang mở" : account.role === "admin" ? "Admin" : ""}</small>
              </button>`,
          )
          .join("");
      }

      async function quickSwitchAccount(accountId) {
        closeAccountMenu();
        if (lockActionInProgress || !isAppUnlocked) return;
        if (accountId === currentAccountId) return;
        if (currentAccountRole !== "admin" && !isAdminViewing()) return;
        if (lockExpiry <= Date.now()) {
          await window.lockApp(true);
          return;
        }

        if (bulkEdits.size) {
          const confirmed = await window.showAppDialog({
            title: "Bỏ thay đổi chưa lưu?",
            message: `Bảng sửa hàng loạt còn ${bulkEdits.size} dòng chưa lưu.`,
            type: "warning",
            confirm: true,
            confirmText: "Bỏ và chuyển",
            cancelText: "Ở lại",
          });
          if (!confirmed || !isAppUnlocked) return;
        }

        const account = accounts.find((item) => item.id === accountId);
        if (!account) return;

        const page =
          document.querySelector(".page.active")?.id.replace(/Page$/, "") ||
          "dashboard";

        lockActionInProgress = true;
        let failed = false;
        try {
          // Chỉ ghi nhớ admin lúc rời chính acc đang login, không ghi đè khi đang xem acc khác
          if (!isAdminViewing()) setAdminSession(currentAccountId);

          stopRealtimeListener();
          stopAdminNotificationListener();
          clearSensitiveUI();

          currentAccountId = account.id;
          currentAccountName = account.name || "Tài khoản";
          currentAccountRole = account.role === "admin" ? "admin" : "user";
          localStorage.setItem(SELECTED_ACCOUNT_KEY, currentAccountId);
          try {
            localStorage.setItem(lastPageKey(), page);
          } catch (_) {}

          updateCurrentAccountButton();
          setFirebaseStatus("● Đang chuyển tài khoản...", "");

          const [lockDoc] = await Promise.all([
            getDoc(getAccountLockRef()),
            loadAccountCategories(),
            loadAccountBanks(),
            loadSharedDateFilter(),
          ]);
          lockPasswordHash = lockDoc.exists()
            ? lockDoc.data().passwordHash || null
            : null;
          lockConfigExists = Boolean(lockPasswordHash);
          isSettingUpPassword = false;
          refreshCategoryUI();

          updateSettingsAccountName();
          updateCurrentAccountButton();
          restoreLastPage();
          void renderAdminAccountSettings();

          await startRealtimeListener();
          startAdminNotificationListener();
          await loadRoomRentData();
          setFirebaseStatus("● Đã kết nối Firebase", "ok");
        } catch (error) {
          console.error("Quick switch error:", error);
          failed = true;
        } finally {
          lockActionInProgress = false;
        }

        if (failed) {
          await window.lockApp();
          await window.showAppDialog({
            title: "Không thể chuyển tài khoản",
            message: "Vui lòng mở khóa lại.",
            type: "error",
          });
        }
      }

      window.backToAdminAccount = () => quickSwitchAccount(adminSessionId);

      document.addEventListener("click", (event) => {
        const choice = event.target.closest("[data-switch]");
        if (choice) void quickSwitchAccount(choice.dataset.switch);
        else if (!event.target.closest("#accountMenu, #currentAccountBtn"))
          closeAccountMenu();
      });
      document.addEventListener("keydown", (event) => {
        if (event.key === "Escape") closeAccountMenu();
      });

      /* =====================================
   HIỂN THỊ THEO ACCOUNT
===================================== */

      // [key, tên hiển thị, vị trí, chỉ dành cho Admin]
      const FEATURES = [
        ["transactions", "Menu Giao dịch", "Menu bên trái → Giao dịch"],
        [
          "roomRent",
          "Menu Quản lý tiền phòng",
          "Menu bên trái → Quản lý tiền phòng",
        ],
        ["loans", "Menu Cho mượn", "Menu bên trái → Cho mượn, và dòng tổng ở Tổng quan"],
        ["notifications", "Menu Thông báo", "Menu bên trái → Thông báo", true],
        [
          "rentOption",
          "Lựa chọn Tiền trọ",
          "Form + Giao dịch (Loại khoản thu / chi)",
        ],
        [
          "transfer",
          "Nút ↔ Chuyển tiền",
          "Góc trên trang Tổng quan và Giao dịch",
        ],
        [
          "addTransaction",
          "Nút + Giao dịch",
          "Góc trên trang Tổng quan và Giao dịch",
        ],
        ["kpiBalance", "Thẻ Số dư", "Tổng quan → hàng thẻ tổng quan đầu trang"],
        [
          "kpiIncome",
          "Thẻ Tổng thu",
          "Tổng quan → hàng thẻ tổng quan đầu trang",
        ],
        ["kpiRent", "Thẻ Tiền trọ", "Tổng quan → hàng thẻ tổng quan đầu trang"],
        [
          "kpiExpense",
          "Thẻ Tổng chi",
          "Tổng quan → hàng thẻ tổng quan đầu trang",
        ],
        [
          "kpiMonth",
          "Thẻ Chi tháng này",
          "Tổng quan → hàng thẻ tổng quan đầu trang",
        ],
        [
          "dateFilter",
          "Khoảng thời gian (Tổng quan)",
          "Tổng quan → khung Từ ngày / Đến ngày",
        ],
        ["chart", "Biểu đồ Thu / Chi 7 ngày", "Tổng quan → biểu đồ cột"],
        [
          "categoryChart",
          "Chi theo nhóm và nguồn tiền",
          "Tổng quan → khung bên cạnh biểu đồ",
        ],
        ["recent", "Giao dịch gần đây", "Tổng quan → danh sách cuối trang"],
        ["categories", "Cài đặt: Danh mục", "Cài đặt → khung Danh mục"],
        [
          "password",
          "Cài đặt: Đổi mật khẩu",
          "Cài đặt → khung Đổi mật khẩu khóa ứng dụng",
        ],
        [
          "backup",
          "Admin: Sao lưu & Khôi phục",
          "Cài đặt → Quản lý tài khoản → mục Sao lưu",
          true,
        ],
        [
          "trash",
          "Admin: Giao dịch của người dùng",
          "Cài đặt → Quản lý tài khoản → mục Giao dịch của người dùng",
          true,
        ],
      ];

      function applyFeatureVisibility() {
        const features =
          accounts.find((account) => account.id === currentAccountId)
            ?.features || {};

        document.querySelectorAll("[data-feature]").forEach((element) => {
          element.classList.toggle(
            "feature-off",
            features[element.dataset.feature] === false,
          );
        });

        // Đang đứng ở trang vừa bị ẩn thì về Dashboard
        const page = document
          .querySelector(".page.active")
          ?.id.replace("Page", "");
        if (page && features[page] === false) window.switchPage("dashboard");
      }

      function renderFeatureToggles() {
        const select = document.getElementById("featureAccount");
        const account = accounts.find((item) => item.id === select.value);

        document.getElementById("featureList").innerHTML = FEATURES.filter(
          ([, , , adminOnly]) => !adminOnly || account?.role === "admin",
        )
          .map(
            ([key, label, where]) =>
              `<label class="feature-toggle"><span>${escapeHtml(label)}<small>${escapeHtml(where)}</small></span><input type="checkbox" role="switch" data-toggle-key="${key}" ${account?.features?.[key] === false ? "" : "checked"} /></label>`,
          )
          .join("");
      }

      function renderFeatureAccountOptions() {
        const select = document.getElementById("featureAccount");
        const selected = select.value || currentAccountId;

        select.innerHTML = accounts
          .map(
            (account) =>
              `<option value="${escapeHtml(account.id)}">${escapeHtml(account.name || "Tài khoản chưa đặt tên")}${account.role === "admin" ? " (Admin)" : ""}</option>`,
          )
          .join("");
        if (accounts.some((account) => account.id === selected))
          select.value = selected;

        renderFeatureToggles();
      }

      window.changeFeatureAccount = function () {
        document.getElementById("featureMessage").textContent = "";
        renderFeatureToggles();
      };

      // Chỉ đổi các ô tick, bấm Lưu mới áp dụng.
      window.presetFeatures = function (preset) {
        document.querySelectorAll("[data-toggle-key]").forEach((box) => {
          box.checked =
            preset === "all" ||
            !["roomRent", "kpiRent", "rentOption"].includes(
              box.dataset.toggleKey,
            );
        });
        document.getElementById("featureMessage").textContent =
          "Bấm Lưu để áp dụng.";
      };

      window.saveFeatures = async function (allUsers = false) {
        if (!canUseBackup()) return;

        const message = document.getElementById("featureMessage");
        const selected = accounts.find(
          (item) => item.id === document.getElementById("featureAccount").value,
        );
        const targets = allUsers
          ? accounts.filter((item) => item.role !== "admin")
          : [selected].filter(Boolean);
        if (!targets.length) return;

        const chosen = {};
        document.querySelectorAll("[data-toggle-key]").forEach((box) => {
          chosen[box.dataset.toggleKey] = box.checked;
        });

        if (allUsers) {
          const confirmed = await window.showAppDialog({
            title: "Áp dụng cho tất cả người dùng?",
            message:
              "Cách hiển thị đang chọn sẽ được lưu cho " +
              targets.length +
              " tài khoản người dùng.",
            type: "warning",
            confirm: true,
            confirmText: "Áp dụng",
            cancelText: "Hủy",
          });

          if (!confirmed || !canUseBackup()) return;
        }

        try {
          const batch = writeBatch(db);

          // Giữ lại các mục không có trên form (vd: mục riêng của Admin)
          const updates = targets.map((account) => [
            account,
            { ...account.features, ...chosen },
          ]);
          updates.forEach(([account, features]) =>
            batch.update(doc(db, "accounts", account.id), {
              features,
              updatedAt: serverTimestamp(),
            }),
          );

          await batch.commit();

          updates.forEach(
            ([account, features]) => (account.features = features),
          );
          applyFeatureVisibility();
          message.textContent =
            "Đã lưu cho " +
            (allUsers
              ? targets.length + " tài khoản người dùng."
              : targets[0].name + ".");
        } catch (error) {
          console.error("Save features error:", error);
          message.textContent = "Không thể lưu. " + (error.message || "");
        }
      };

      document.addEventListener("keydown", (event) => {
        if (event.key !== "Escape") return;
        document
          .querySelectorAll("[data-admin-action-row]")
          .forEach((row) => (row.style.display = "none"));
      });

      async function renderAdminAccountSettings() {
        const card = document.getElementById("adminAccountSettingsCard");
        const list = document.getElementById("adminAccountList");
        const message = document.getElementById("adminAccountMessage");

        if (!card || !list || !message) return;

        const isAdmin =
          Boolean(db) &&
          isAppUnlocked &&
          Boolean(currentAccountId) &&
          currentAccountRole === "admin";

        card.style.display = isAdmin ? "" : "none";

        if (!isAdmin) {
          list.innerHTML = "";
          message.textContent = "";
          return;
        }

        message.textContent = "Đang tải danh sách tài khoản...";
        list.innerHTML = "";

        try {
          await loadAccounts();

          // Chỉ tiếp tục nếu phiên hiện tại vẫn là Admin đã mở khóa.
          if (!isAppUnlocked || currentAccountRole !== "admin") {
            card.style.display = "none";
            list.innerHTML = "";
            return;
          }

          if (!accounts.length) {
            message.textContent = "Chưa có tài khoản nào.";
            return;
          }

          message.textContent = "";
          renderHiddenAccounts();
          renderBackupAccountOptions();
          renderFeatureAccountOptions();

          const formatAccountDate = (timestamp) => {
            if (!timestamp?.toDate) return "-";

            return timestamp.toDate().toLocaleDateString("vi-VN");
          };

          list.innerHTML = `
      <div class="admin-account-table-wrap">
        <table class="admin-account-table">
          <thead>
            <tr>
              <th>Tên tài khoản</th>
              <th>Vai trò</th>
              <th>Trạng thái</th>
              <th>Ngày tạo</th>
              <th>Đăng nhập cuối</th>
              <th>Thao tác</th>
            </tr>
          </thead>

          <tbody>
            ${accounts
              .map((account) => {
                const id = escapeHtml(account.id);
                const name = escapeHtml(account.name || "Tài khoản chưa đặt tên");

                const role = account.role === "admin" ? "admin" : "user";

                const roleText = role === "admin" ? "Admin" : "Người dùng";

                const isCurrent = account.id === currentAccountId;

                const createdDate = formatAccountDate(account.createdAt);

                // Hiện tại app chưa lưu lastLoginAt,
                // nên tạm thời hiển thị "-"
                const lastLogin = formatAccountDate(account.lastLoginAt);

                return `
                  <tr data-admin-account-row="${id}">
                    <td>
                      <div class="admin-account-name">
                        ${name}
                        ${
                          isCurrent
                            ? `<span class="admin-account-current">
                                (Đang dùng)
                              </span>`
                            : ""
                        }
                      </div>
                    </td>

                    <td>
                      <span class="admin-account-role">
                        ${roleText}
                      </span>
                    </td>

                    <td>
                      <span class="admin-account-status">
                        Đang hoạt động
                      </span>
                    </td>

                    <td>
                      ${createdDate}
                    </td>

                    <td>
                      ${lastLogin}
                    </td>

                    <td>
                      <button
                        type="button"
                        class="admin-account-action-btn"
                        data-account-action="${id}"
                        title="Quản lý tài khoản"
                      >
                        ⚙️
                      </button>
                    </td>
                  </tr>

                  <tr
                    data-admin-action-row="${id}"
                    style="display: none;"
                  >
                    <td colspan="6">
                      <div
                        class="admin-account-action-panel"
                        data-action-panel="${id}"
                      >
                        <div class="admin-sheet-head">
                          <div>
                            <div class="admin-sheet-title">${name}</div>
                            <div class="admin-sheet-sub">${roleText}${isCurrent ? " · Đang dùng" : ""}</div>
                          </div>
                          <button type="button" class="admin-sheet-close" data-close-action aria-label="Đóng">✕</button>
                        </div>

                        <div class="admin-account-action-inner">

                          <div class="field">
                            <label>Tên tài khoản</label>
                            <input
                              type="text"
                              data-rename-input="${id}"
                              value="${name}"
                              maxlength="50"
                              autocomplete="off"
                            />
                          </div>

                          <button
                            type="button"
                            class="secondary-btn"
                            data-rename-account="${id}"
                          >
                            ✏️ Lưu tên mới
                          </button>

                          <div class="field">
                            <label>Vai trò</label>

                            <select
                              data-account-role="${id}"
                            >
                              <option
                                value="user"
                                ${role === "user" ? "selected" : ""}
                              >
                                Người dùng
                              </option>

                              <option
                                value="admin"
                                ${role === "admin" ? "selected" : ""}
                              >
                                Admin
                              </option>
                            </select>
                          </div>

                          <div class="field">
                            <label>
                              Mật khẩu khóa ứng dụng mới
                            </label>

                            <input
                              type="password"
                              data-reset-password-for="${id}"
                              placeholder="Nhập mật khẩu mới (ít nhất 4 ký tự)"
                              minlength="4"
                              autocomplete="new-password"
                            />
                          </div>

                          <button
                            type="button"
                            class="secondary-btn"
                            data-reset-account="${id}"
                          >
                            🔑 Đặt lại khóa ứng dụng
                          </button>

                          ${
                            isCurrent || account.id === adminSessionId
                              ? ""
                              : `<button type="button" class="secondary-btn admin-delete-btn" data-delete-account="${id}">🙈 Ẩn tài khoản</button>`
                          }

                        </div>
                      </div>
                    </td>
                  </tr>
                `;
              })
              .join("")}
          </tbody>
        </table>
      </div>
    `;

          // =====================================
          // TOGGLE ACTION PANEL
          // =====================================

          // Đóng popup khi bấm ✕ hoặc bấm ra vùng tối phía ngoài
          list.querySelectorAll("[data-admin-action-row]").forEach((row) => {
            row.addEventListener("click", (event) => {
              if (
                event.target.tagName === "TD" ||
                event.target.closest("[data-close-action]")
              ) {
                row.style.display = "none";
              }
            });
          });

          list.querySelectorAll("[data-account-action]").forEach((button) => {
            button.addEventListener("click", () => {
              const accountId = button.dataset.accountAction;

              const row = list.querySelector(
                `[data-admin-action-row="${accountId}"]`,
              );

              if (!row) return;

              const panel = row.querySelector(
                `[data-action-panel="${accountId}"]`,
              );

              if (!panel) return;

              const isOpen = row.style.display === "table-row";

              // Đóng tất cả các panel khác
              list
                .querySelectorAll("[data-admin-action-row]")
                .forEach((item) => {
                  item.style.display = "none";

                  const itemPanel = item.querySelector("[data-action-panel]");

                  if (itemPanel) {
                    itemPanel.style.display = "none";
                  }
                });

              // Nếu đang đóng → mở
              if (!isOpen) {
                row.style.display = "table-row";
                panel.style.display = "block";
              }
            });
          });
          // Đổi tên / xoá tài khoản
          list.querySelectorAll("[data-rename-account]").forEach((button) => {
            const accountId = button.dataset.renameAccount;
            const input = list.querySelector(
              `[data-rename-input="${accountId}"]`,
            );
            button.addEventListener("click", () =>
              window.renameAccount(accountId, input.value),
            );
            input.addEventListener("keydown", (event) => {
              if (event.key !== "Enter" || event.isComposing) return;
              event.preventDefault();
              input.blur();
              button.click();
            });
          });

          list.querySelectorAll("[data-delete-account]").forEach((button) => {
            button.addEventListener("click", () =>
              window.deleteAccount(button.dataset.deleteAccount),
            );
          });

          // =====================================
          // ĐỔI ROLE
          // =====================================

          list.querySelectorAll("[data-account-role]").forEach((select) => {
            select.addEventListener("change", async () => {
              await window.updateAccountRole(
                select.dataset.accountRole,
                select.value,
              );
            });
          });

          // =====================================
          // RESET APP LOCK
          // =====================================

          list.querySelectorAll("[data-reset-account]").forEach((button) => {
            button.addEventListener("click", async () => {
              await window.resetAccountAppLock(button.dataset.resetAccount);
            });
          });
        } catch (error) {
          console.error("Render admin account settings error:", error);

          message.textContent =
            "Không thể tải danh sách tài khoản.\n" +
            (error.message || "Lỗi không xác định.");
        }
      }

      /* =====================================
   UPDATE ACCOUNT ROLE
===================================== */

      const canManageAccounts = () =>
        Boolean(db) &&
        isAppUnlocked &&
        Boolean(currentAccountId) &&
        currentAccountRole === "admin";

      const showAccountError = (title, message) =>
        window.showAppDialog({ title, message, type: "warning" });

      window.renameAccount = async function (accountId, value) {
        if (!canManageAccounts()) return;
        const name = value.trim();

        try {
          await loadAccounts();
          const account = accounts.find((item) => item.id === accountId);
          if (!account) throw new Error("Không tìm thấy tài khoản.");

          if (!name) {
            await showAccountError("Chưa đổi được tên", "Vui lòng nhập tên tài khoản.");
            return;
          }
          if (name === account.name) return;

          const duplicate = accounts.some(
            (item) =>
              item.id !== accountId &&
              (item.name || "").trim().toLowerCase() === name.toLowerCase(),
          );
          if (duplicate) {
            await showAccountError("Chưa đổi được tên", "Đã có tài khoản khác dùng tên này.");
            return;
          }

          if (!canManageAccounts()) return;
          await updateDoc(doc(db, "accounts", accountId), {
            name,
            updatedAt: serverTimestamp(),
          });

          if (accountId === currentAccountId) {
            currentAccountName = name;
            updateCurrentAccountButton();
            updateSettingsAccountName();
            updateCategorySettingsAccountName();
            updateAdminViewBanner();
          }

          await renderAdminAccountSettings();
          renderAccountList();
          await window.showAppDialog({
            title: "Đổi tên thành công",
            message: 'Tài khoản đã được đổi tên thành "' + name + '".',
            type: "success",
          });
        } catch (error) {
          console.error("Rename account error:", error);
          await showAccountError("Không thể đổi tên", error.message || "Lỗi không xác định.");
        }
      };

      window.deleteAccount = async function (accountId) {
        // Không cho xoá tài khoản đang dùng, nên luôn còn ít nhất một Admin
        const isSelf = () =>
          accountId === currentAccountId || accountId === adminSessionId;
        if (!canManageAccounts() || isSelf()) return;

        try {
          await loadAccounts();
          const account = accounts.find((item) => item.id === accountId);
          if (!account) throw new Error("Không tìm thấy tài khoản.");
          const name = account.name || "Tài khoản chưa đặt tên";

          const confirmed = await window.showAppDialog({
            title: "Ẩn tài khoản?",
            message:
              'Tài khoản "' +
              name +
              '" sẽ bị ẩn khỏi ứng dụng. Dữ liệu vẫn được giữ lại.\n\n' +
              'Bạn có thể khôi phục trong mục "Tài khoản đã ẩn".',
            type: "danger",
            confirm: true,
            confirmText: "Ẩn tài khoản",
            cancelText: "Hủy",
          });
          if (!confirmed || !canManageAccounts() || isSelf()) return;

          await updateDoc(doc(db, "accounts", accountId), {
            deletedAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });

          await renderAdminAccountSettings();
          renderAccountList();
          await window.showAppDialog({
            title: "Đã ẩn tài khoản",
            message: 'Tài khoản "' + name + '" đã được ẩn.',
            type: "success",
          });
        } catch (error) {
          console.error("Delete account error:", error);
          await showAccountError("Không thể ẩn tài khoản", error.message || "Lỗi không xác định.");
        }
      };

      function renderHiddenAccounts() {
        const box = document.getElementById("adminHiddenAccounts");
        if (!box) return;

        if (!canManageAccounts() || !hiddenAccounts.length) {
          box.innerHTML = "";
          return;
        }

        const wasOpen = box.querySelector("details")?.open;
        box.innerHTML = `
          <details class="hidden-accounts"${wasOpen ? " open" : ""}>
            <summary>🙈 Tài khoản đã ẩn (${hiddenAccounts.length})</summary>
            ${hiddenAccounts
              .map(
                (account) => `
                  <div class="hidden-account">
                    <strong>${escapeHtml(account.name || "Tài khoản chưa đặt tên")}</strong>
                    <button type="button" class="secondary-btn" data-restore-account="${escapeHtml(account.id)}">↩️ Khôi phục</button>
                    <button type="button" class="secondary-btn hidden-account-purge" data-purge-account="${escapeHtml(account.id)}">🗑️ Xoá vĩnh viễn</button>
                  </div>`,
              )
              .join("")}
          </details>`;

        box.querySelectorAll("[data-restore-account]").forEach((button) => {
          button.addEventListener("click", () =>
            restoreHiddenAccount(button.dataset.restoreAccount),
          );
        });
        box.querySelectorAll("[data-purge-account]").forEach((button) => {
          button.addEventListener("click", () =>
            purgeAccount(button.dataset.purgeAccount),
          );
        });
      }

      async function restoreHiddenAccount(accountId) {
        if (!canManageAccounts()) return;
        try {
          await updateDoc(doc(db, "accounts", accountId), {
            deletedAt: null,
            updatedAt: serverTimestamp(),
          });
          await renderAdminAccountSettings();
          renderAccountList();
        } catch (error) {
          console.error("Restore account error:", error);
          await showAccountError("Không thể khôi phục", error.message || "Lỗi không xác định.");
        }
      }

      let purgeBusy = false;

      async function purgeAccount(accountId) {
        if (!canManageAccounts() || purgeBusy) return;
        purgeBusy = true;

        try {
          // Chỉ xoá được tài khoản đang ở trạng thái ẩn
          await loadAccounts();
          const account = hiddenAccounts.find((item) => item.id === accountId);
          if (!account) {
            await renderAdminAccountSettings();
            return;
          }
          const name = account.name || "Tài khoản chưa đặt tên";

          const ask = (title, message, confirmText) =>
            window.showAppDialog({
              title,
              message,
              type: "danger",
              confirm: true,
              confirmText,
              cancelText: "Hủy",
            });

          if (
            !(await ask(
              "Xoá vĩnh viễn?",
              'Toàn bộ giao dịch, tiền phòng, cài đặt và thông báo của "' +
                name +
                '" sẽ bị xoá.\n\nKhông thể khôi phục. Muốn giữ bản sao lưu thì bấm Hủy, khôi phục tài khoản rồi sao lưu trước.',
              "Tiếp tục",
            ))
          )
            return;
          if (
            !(await ask(
              "Xác nhận lần cuối",
              'Xoá vĩnh viễn "' + name + '"?',
              "Xoá vĩnh viễn",
            ))
          )
            return;
          if (!canManageAccounts()) return;

          const message = document.getElementById("adminAccountMessage");
          message.textContent = "Đang xoá dữ liệu, đừng đóng trang...";

          // Firestore không tự xoá dữ liệu con, phải xoá từng nhóm
          const refs = [];
          for (const path of [...BACKUP_COLLECTIONS, "trash", "settings"]) {
            const snapshot = await getDocsFromServer(
              collection(db, "accounts", accountId, path),
            );
            snapshot.docs.forEach((item) => refs.push(item.ref));
          }
          const notifications = await getDocsFromServer(
            collection(db, "notifications"),
          );
          notifications.docs.forEach((item) => {
            if (item.data().accountId === accountId) refs.push(item.ref);
          });
          // Xoá tài khoản sau cùng: nếu lỗi giữa chừng vẫn bấm xoá lại được
          refs.push(doc(db, "accounts", accountId));

          for (let start = 0; start < refs.length; start += 400) {
            const batch = writeBatch(db);
            refs.slice(start, start + 400).forEach((ref) => batch.delete(ref));
            await batch.commit();
          }

          await renderAdminAccountSettings();
          await window.showAppDialog({
            title: "Đã xoá vĩnh viễn",
            message: 'Tài khoản "' + name + '" và dữ liệu của nó đã được xoá.',
            type: "success",
          });
        } catch (error) {
          console.error("Purge account error:", error);
          await renderAdminAccountSettings();
          await showAccountError(
            "Chưa xoá xong",
            (error.message || "Lỗi không xác định.") + "\n\nBạn có thể bấm xoá lại.",
          );
        } finally {
          purgeBusy = false;
        }
      }

      window.updateAccountRole = async function (accountId, newRole) {
        if (
          !db ||
          !isAppUnlocked ||
          !currentAccountId ||
          currentAccountRole !== "admin"
        ) {
          return;
        }

        if (!["admin", "user"].includes(newRole)) {
          await renderAdminAccountSettings();
          return;
        }

        try {
          await loadAccounts();

          const account = accounts.find((item) => item.id === accountId);

          if (!account) {
            throw new Error("Không tìm thấy tài khoản.");
          }

          if (account.role === newRole) return;

          // Không cho phép hạ quyền Admin cuối cùng.
          const adminCount = accounts.filter(
            (item) => item.role === "admin",
          ).length;

          if (
            account.role === "admin" &&
            newRole === "user" &&
            adminCount <= 1
          ) {
            await window.showAppDialog({
              title: "Không thể đổi role",
              message:
                "Đây là Admin cuối cùng. Hãy cấp quyền Admin cho một tài khoản khác trước.",
              type: "warning",
            });

            await renderAdminAccountSettings();
            return;
          }

          const confirmed = await window.showAppDialog({
            title: "Xác nhận đổi role",
            message:
              'Bạn có chắc muốn đổi tài khoản "' +
              (account.name || "Tài khoản chưa đặt tên") +
              '" thành ' +
              (newRole === "admin" ? "Admin" : "Người dùng") +
              " không?",
            type: "warning",
            confirm: true,
            confirmText: "Xác nhận",
            cancelText: "Hủy",
          });

          if (!confirmed) {
            await renderAdminAccountSettings();
            return;
          }

          // Kiểm tra lại quyền trước khi ghi dữ liệu.
          if (!isAppUnlocked || currentAccountRole !== "admin") {
            await renderAdminAccountSettings();
            return;
          }

          await updateDoc(doc(db, "accounts", accountId), {
            role: newRole,
            updatedAt: serverTimestamp(),
          });

          if (accountId === currentAccountId) {
            currentAccountRole = newRole;
            updateCurrentAccountButton();
          }

          await renderAdminAccountSettings();

          await window.showAppDialog({
            title: "Cập nhật thành công",
            message:
              'Vai trò của tài khoản "' +
              (account.name || "Tài khoản chưa đặt tên") +
              '" đã được đổi thành ' +
              (newRole === "admin" ? "Admin" : "Người dùng") +
              ".",
            type: "success",
          });
        } catch (error) {
          console.error("Update account role error:", error);

          await window.showAppDialog({
            title: "Không thể đổi role",
            message: error.message || "Lỗi không xác định.",
            type: "error",
          });

          await renderAdminAccountSettings();
        }
      };

      /* =====================================
   RESET ANOTHER ACCOUNT'S APP LOCK
===================================== */

      window.resetAccountAppLock = async function (accountId) {
        if (
          !db ||
          !isAppUnlocked ||
          !currentAccountId ||
          currentAccountRole !== "admin"
        ) {
          return;
        }

        const actionRow = document.querySelector(
          `[data-admin-action-row="${accountId}"]`,
        );

        const passwordInput = actionRow?.querySelector(
          `[data-reset-password-for="${accountId}"]`,
        );

        if (!passwordInput) return;

        const newPassword = passwordInput.value;

        if (newPassword.length < 4) {
          await window.showAppDialog({
            title: "Mật khẩu chưa hợp lệ",
            message: "Mật khẩu khóa ứng dụng mới phải có ít nhất 4 ký tự.",
            type: "warning",
          });
          return;
        }

        try {
          await loadAccounts();

          const account = accounts.find((item) => item.id === accountId);

          if (!account) {
            throw new Error("Không tìm thấy tài khoản.");
          }

          const confirmed = await window.showAppDialog({
            title: "Đặt lại khóa ứng dụng?",
            message:
              'Bạn sẽ đặt mật khẩu khóa ứng dụng mới cho tài khoản "' +
              (account.name || "Tài khoản chưa đặt tên") +
              '". Hãy đảm bảo bạn đã thông báo mật khẩu mới cho người sử dụng.',
            type: "warning",
            confirm: true,
            confirmText: "Đặt lại mật khẩu",
            cancelText: "Hủy",
          });

          if (!confirmed) return;

          // Kiểm tra lại quyền trước khi ghi dữ liệu.
          if (!isAppUnlocked || currentAccountRole !== "admin") {
            return;
          }

          const passwordHash = await hashPassword(newPassword);

          await setDoc(
            doc(db, "accounts", accountId, "settings", "appLock"),
            {
              passwordHash,
              updatedAt: serverTimestamp(),
            },
            { merge: true },
          );

          // Nếu reset chính Account đang sử dụng, cập nhật hash trong phiên hiện tại.
          if (accountId === currentAccountId) {
            lockPasswordHash = passwordHash;
            lockConfigExists = true;
          }

          passwordInput.value = "";

          await window.showAppDialog({
            title: "Đặt lại thành công",
            message:
              'Mật khẩu khóa ứng dụng của tài khoản "' +
              (account.name || "Tài khoản chưa đặt tên") +
              '" đã được cập nhật.',
            type: "success",
          });
        } catch (error) {
          console.error("Reset account App Lock error:", error);

          await window.showAppDialog({
            title: "Không thể đặt lại mật khẩu",
            message: error.message || "Lỗi không xác định.",
            type: "error",
          });
        }
      };

      window.createAccount = async function () {
        if (!db || !isAppUnlocked || currentAccountRole !== "admin") {
          return;
        }

        const input = document.getElementById("newAccountName");
        const passwordInput = document.getElementById("newAccountPassword");
        const confirmInput = document.getElementById(
          "confirmNewAccountPassword",
        );
        const errorBox =
          document.getElementById("adminCreateAccountError") ||
          document.getElementById("accountScreenError");

        if (!input || !passwordInput || !confirmInput || !errorBox) {
          console.error("Create Account form elements are missing.");
          return;
        }
        const name = input.value.trim();
        const password = passwordInput.value;
        const confirmation = confirmInput.value;

        errorBox.textContent = "";

        if (!name) {
          errorBox.textContent = "Vui lòng nhập tên tài khoản.";
          return;
        }

        if (password.length < 4) {
          errorBox.textContent = "Mật khẩu khóa ứng dụng cần có ít nhất 4 ký tự.";
          return;
        }

        if (password !== confirmation) {
          errorBox.textContent = "Mật khẩu xác nhận không khớp.";
          return;
        }

        try {
          const passwordHash = await hashPassword(password);

          // Account mới luôn là User
          const accountRef = await addDoc(collection(db, "accounts"), {
            name,
            role: "user",
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });

          // Tạo App Lock luôn cho User mới
          await setDoc(
            doc(db, "accounts", accountRef.id, "settings", "appLock"),
            {
              passwordHash,
              createdAt: serverTimestamp(),
              updatedAt: serverTimestamp(),
            },
          );

          input.value = "";
          passwordInput.value = "";
          confirmInput.value = "";

          window.hideCreateAccountForm();

          await loadAccounts();
          renderAccountList();
          await renderAdminAccountSettings();
          await window.showAppDialog({
            title: "Tạo tài khoản thành công",
            message:
              'Tài khoản "' +
              name +
              '" đã được tạo.\n\n' +
              "Tài khoản này là Người dùng và đã có khóa ứng dụng.",
            type: "success",
          });
        } catch (error) {
          console.error("Create account error:", error);

          errorBox.textContent =
            "Không thể tạo tài khoản.\n" + (error.message || "");
        }
      };

      function updateSettingsAccountName() {
        applyFeatureVisibility();
        const element = document.getElementById("settingsAccountName");

        if (element) {
          element.textContent = currentAccountName || "—";
        }
      }
      async function selectAccount(accountId) {
        if (!db || lockActionInProgress) return;
        setAdminSession(null);

        const account = accounts.find((item) => item.id === accountId);
        if (!account) return;

        // Xóa dữ liệu Room Rent của Account trước
        clearRoomRentSensitiveUI();

        lockActionInProgress = true;

        const notice = document.getElementById("accountScreenError");
        const choices = document.querySelectorAll("#accountList button");
        notice.textContent = "Đang tải tài khoản...";
        choices.forEach((button) => (button.disabled = true));

        try {
          currentAccountId = account.id;
          currentAccountName = account.name || "Tài khoản";
          currentAccountRole = account.role === "admin" ? "admin" : "user";
          accountCategories = [];
          accountBanks = [];
          updateSettingsAccountName();

          localStorage.setItem(SELECTED_ACCOUNT_KEY, currentAccountId);

          lockPasswordHash = null;
          lockConfigExists = false;
          isAppUnlocked = false;
          lockExpiry = 0;

          localStorage.removeItem(LOCK_EXPIRY_KEY);

          /*
      Quan trọng:
      KHÔNG hideAccountScreen() ở đây.

      Giữ Account screen phía trước trong lúc
      Firebase kiểm tra App Lock.
    */
          await initializeAccountLock();

          /*
      initializeAccountLock() đã xác định xong:
      - có password → showLockScreen()
      - chưa có password → showLockScreen(setup mode)

      Lúc này mới ẩn Account screen.
    */
          hideAccountScreen();
        } finally {
          notice.textContent = "";
          choices.forEach((button) => (button.disabled = false));
          lockActionInProgress = false;
        }
      }

      /* =====================================
   APP LOCK SCREEN
===================================== */

      function showLockScreen(message = "", setupMode = false) {
        const screen = document.getElementById("appLockScreen");

        screen.classList.remove("hidden");

        document.getElementById("lockTitle").textContent = setupMode
          ? "Tạo khóa ứng dụng"
          : "Sổ thu chi đang khóa";

        document.getElementById("lockDescription").textContent = setupMode
          ? "Tạo mật khẩu để bảo vệ tài khoản này."
          : "Nhập mật khẩu để tiếp tục xem dữ liệu thu chi.";

        document.getElementById("lockPassword").value = "";

        document.getElementById("lockError").textContent =
          typeof message === "string" ? message : "";

        document.getElementById("lockSubmitBtn").textContent = setupMode
          ? "Tạo khóa ứng dụng"
          : "Mở khóa";

        setTimeout(() => {
          document.getElementById("lockPassword")?.focus();
        }, 0);
      }

      function hideLockScreen() {
        document.getElementById("appLockScreen").classList.add("hidden");
      }

      function clearRoomRentBillFormUI(clearSelection = false) {
        // Xóa toàn bộ dữ liệu đang hiển thị trong form tính tiền
        const inputIds = [
          "roomElectricityOld",
          "roomElectricityNew",
          "roomElectricityRatePreview",
          "roomWaterOld",
          "roomWaterNew",
          "roomWaterRatePreview",
          "roomBillRent",
          "roomBillGarbage",
          "roomBillOtherName",
          "roomBillOtherAmount",
        ];

        inputIds.forEach((id) => {
          const input = document.getElementById(id);
          if (input) input.value = "";
        });

        // Chỉ xóa lựa chọn phòng/tháng khi đổi Account
        if (clearSelection) {
          const roomSelect = document.getElementById("roomBillRoom");
          const monthInput = document.getElementById("roomBillMonth");

          if (roomSelect) roomSelect.value = "";
          if (monthInput) monthInput.value = "";
        }

        // Reset trạng thái chỉnh sửa hóa đơn
        editingRoomRentBillId = null;

        const saveBtn = document.getElementById("saveRoomBillBtn");

        if (saveBtn) {
          saveBtn.textContent = "💾 Lưu hóa đơn";
        }

        // Xóa các kết quả tính toán cũ
        const outputIds = [
          "roomElectricityUsage",
          "roomElectricityAmount",
          "roomWaterUsage",
          "roomWaterAmount",
          "roomBillTotal",
        ];

        const outputDefaults = {
          roomElectricityUsage: "0 kWh",
          roomElectricityAmount: "0 ₫",
          roomWaterUsage: "0 m³",
          roomWaterAmount: "0 ₫",
          roomBillTotal: "0 ₫",
        };

        outputIds.forEach((id) => {
          const element = document.getElementById(id);

          if (element) {
            element.textContent = outputDefaults[id];
          }
        });

        const message = document.getElementById("roomRentBillMessage");

        if (message) message.textContent = "";
      }

      function clearRoomRentSensitiveUI() {
        roomRentRooms = [];
        roomRentBills = [];
        document.getElementById("roomRentUnpaidMonths").innerHTML = "";

        roomRentConfig = {
          electricityRate: 4000,
          waterRate: 25000,
        };

        roomRentLoadedAccountId = null;

        // Xóa dữ liệu form tính tiền của Account trước
        clearRoomRentBillFormUI(true);

        // Xóa danh sách phòng và lịch sử
        const roomList = document.getElementById("roomRentRoomList");
        const roomHistory = document.getElementById("roomRentHistoryBody");

        if (roomList) roomList.innerHTML = "";
        if (roomHistory) roomHistory.innerHTML = "";

        // Reset bộ lọc lịch sử
        const historyFilter = document.getElementById("roomHistoryFilter");

        if (historyFilter) {
          historyFilter.innerHTML = '<option value="">Tất cả phòng</option>';
        }

        const historyMonth = document.getElementById("roomHistoryMonth");

        if (historyMonth) historyMonth.value = "";

        // Xóa thông báo
        const message = document.getElementById("roomRentBillMessage");

        if (message) message.textContent = "";
      }

      function clearSensitiveUI() {
        window.resetTrashTool();
        window.closeLoanModal();
        transactions = [];
        renderLoans();
        accountCategories = [];
        accountBanks = [];
        document
          .querySelectorAll(".bank-breakdown")
          .forEach((box) => box.remove());

        // Clear Room Rent data
        clearRoomRentSensitiveUI();

        const roomList = document.getElementById("roomRentRoomList");
        const roomHistory = document.getElementById("roomRentHistoryBody");

        if (roomList) {
          roomList.innerHTML = "";
        }

        if (roomHistory) {
          roomHistory.innerHTML = "";
        }

        const roomBillMessage = document.getElementById("roomRentBillMessage");

        if (roomBillMessage) {
          roomBillMessage.textContent = "";
        }

        if (weeklyChart) {
          weeklyChart.destroy();
          weeklyChart = null;
        }

        closeModal();

        [
          "balanceTotalValue",
          "balanceCashValue",
          "balanceBankValue",

          "incomeTotalValue",
          "incomeCashValue",
          "incomeBankValue",

          // 🏠 Tiền trọ
          "rentIncomeValue",
          "rentIncomeCashValue",
          "rentIncomeBankValue",

          "expenseTotalValue",
          "expenseCashValue",
          "expenseBankValue",

          "monthExpenseTotalValue",
          "monthExpenseCashValue",
          "monthExpenseBankValue",
        ].forEach((id) => {
          const element = document.getElementById(id);

          if (element) {
            element.textContent = "—";
          }
        });
        document.getElementById("categoryList").innerHTML = "";

        document.getElementById("recentTransactions").innerHTML = "";

        document.getElementById("sourceList").innerHTML = "";

        document.getElementById("transactionTableBody").innerHTML = "";

        document.getElementById("rangeIncome").textContent = "—";

        document.getElementById("rangeExpense").textContent = "—";

        document.getElementById("rangeCount").textContent = "—";

        const adminAccountCard = document.getElementById(
          "adminAccountSettingsCard",
        );

        const adminAccountList = document.getElementById("adminAccountList");

        const adminAccountMessage = document.getElementById(
          "adminAccountMessage",
        );

        window.hideCreateAccountForm();

        if (adminAccountCard) {
          adminAccountCard.style.display = "none";
        }

        if (adminAccountList) {
          adminAccountList.innerHTML = "";
        }
        document.getElementById("adminHiddenAccounts").innerHTML = "";

        if (adminAccountMessage) {
          adminAccountMessage.textContent = "";
        }
      }

      function stopRealtimeListener() {
        if (unsubscribeTransactions) {
          unsubscribeTransactions();
          unsubscribeTransactions = null;
        }
      }

      /* =====================================
   LOCK COUNTDOWN
===================================== */

      function updateLockCountdown() {
        const countdown = document.getElementById("lockCountdown");

        if (!isAppUnlocked || !lockExpiry) {
          countdown.textContent = "--:--:--";

          return;
        }

        const remaining = lockExpiry - Date.now();

        if (remaining <= 0) {
          lockApp(true);
          return;
        }

        const totalSeconds = Math.ceil(remaining / 1000);

        const hours = Math.floor(totalSeconds / 3600);

        const minutes = Math.floor((totalSeconds % 3600) / 60);

        const seconds = totalSeconds % 60;

        countdown.textContent =
          String(hours).padStart(2, "0") +
          ":" +
          String(minutes).padStart(2, "0") +
          ":" +
          String(seconds).padStart(2, "0");
      }

      function startLockCountdown() {
        clearInterval(lockTimer);

        updateLockCountdown();

        lockTimer = setInterval(updateLockCountdown, 1000);
      }

      /* =====================================
   ADMIN NOTIFICATIONS
===================================== */

      function updateAdminNotificationUI() {
        const button = document.getElementById("adminNotificationBtn");
        const badge = document.getElementById("adminNotificationBadge");

        if (!button || !badge) return;

        const isAdmin =
          isAppUnlocked && currentAccountId && currentAccountRole === "admin";

        button.style.display = isAdmin ? "" : "none";

        // Hết quyền Admin (khóa app, đổi Account) thì rời trang Thông báo
        if (
          !isAdmin &&
          document
            .getElementById("notificationsPage")
            .classList.contains("active")
        ) {
          window.switchPage("dashboard");
        }

        if (!isAdmin) {
          badge.style.display = "none";
          return;
        }

        const unreadCount = adminNotifications.filter(
          (item) => item.read !== true,
        ).length;

        if (unreadCount > 0) {
          badge.textContent = unreadCount > 99 ? "99+" : String(unreadCount);
          badge.style.display = "block";
        } else {
          badge.style.display = "none";
        }
      }

      /* =====================================
   RENDER ADMIN NOTIFICATIONS
===================================== */

      function renderAdminNotifications() {
        const container = document.getElementById("adminNotificationList");

        if (!container) return;

        if (!adminNotifications.length) {
          container.innerHTML = `
      <div class="empty-state">
        Không có thông báo mới.
      </div>
    `;
          return;
        }

        container.innerHTML = adminNotifications
          .map((notification) => {
            const isExpense = notification.transactionType === "expense";

            const isTransfer = notification.transactionType === "transfer";
            const tone = isTransfer
              ? "transfer"
              : isExpense
                ? "expense"
                : "income";
            const typeText = notification.loanKind
              ? notification.loanKind === "lend"
                ? "khoản cho mượn"
                : "khoản thu nợ"
              : isTransfer
              ? "chuyển tiền"
              : isExpense
                ? "giao dịch Chi"
                : "giao dịch Thu";

            const eventType = notification.type;

            if (eventType === "bill_deleted" || eventType === "room_deleted")
              return renderRoomNotification(notification);

            let actionText = "";
            let actionIcon = "";

            if (eventType === "transaction_added") {
              actionText = "đã thêm";
              actionIcon = "➕";
            } else if (eventType === "transaction_edited") {
              actionText = "đã sửa";
              actionIcon = "✏️";
            } else if (eventType === "transaction_deleted") {
              actionText = "đã xóa";
              actionIcon = "🗑️";
            } else {
              return "";
            }

            const accountName = escapeHtml(
              notification.accountName || "Tài khoản",
            );

            const describe = (item) => ({
              Loại:
                item.type === "transfer"
                  ? "Chuyển tiền"
                  : item.type === "expense"
                    ? "Chi"
                    : "Thu",
              "Số tiền": formatMoney(Number(item.amount || 0)),
              "Danh mục": item.category || "",
              "Người mượn": item.borrower || "",
              "Hẹn trả": item.dueDate ? formatDate(item.dueDate) : "",
              ...(item.type === "transfer"
                ? {
                    "Chuyển từ": item.sourceLabel?.split(" → ")[0] || "",
                    "Chuyển đến": item.sourceLabel?.split(" → ")[1] || "",
                  }
                : {
                    "Nguồn tiền":
                      item.sourceLabel ||
                      (item.source ? getSourceLabel(item.source) : ""),
                  }),
              "Ngày giao dịch": item.date ? formatDate(item.date) : "",
              "Ghi chú": item.note || "",
            });
            const now = describe({
              ...notification,
              type: notification.transactionType,
            });
            const detail = [
              "Người mượn",
              "Hẹn trả",
              "Ngày giao dịch",
              "Danh mục",
              "Nguồn tiền",
              "Chuyển từ",
              "Chuyển đến",
              "Ghi chú",
            ]
              .filter((key) => now[key])
              .map((key) => `<div>${key}: ${escapeHtml(now[key])}</div>`)
              .join("");

            const createdAt = notification.createdAt?.toDate?.();
            const timeText = createdAt
              ? createdAt.toLocaleString("vi-VN", {
                  hour: "2-digit",
                  minute: "2-digit",
                  day: "2-digit",
                  month: "2-digit",
                })
              : "";

            const amount = formatMoney(Number(notification.amount || 0));

            const unreadClass = notification.read === true ? "" : " is-unread";

            // Chỉ liệt kê những gì đã đổi: cũ → mới
            let previousInfo = "";

            if (eventType === "transaction_edited" && notification.previous) {
              const before = describe(notification.previous);
              const changes = Object.keys({ ...before, ...now })
                .filter((key) => (before[key] || "") !== (now[key] || ""))
                .map(
                  (key) =>
                    `<div>${key}: ${escapeHtml(before[key] || "(trống)")} → <strong>${escapeHtml(now[key] || "(trống)")}</strong></div>`,
                )
                .join("");

              previousInfo = `<div class="noti-previous">${changes ? "Đã đổi (cũ → mới):" + changes : "Các thông tin chính không đổi."}</div>`;
            }

            return `
        <div class="noti-item ${tone}${unreadClass}" data-noti-id="${notification.id}"${unreadClass ? ' role="button" tabindex="0"' : ""}>
          <div class="noti-icon">${actionIcon}</div>
          <div class="noti-body">
            <div class="noti-title"><strong>${accountName}</strong> ${actionText} ${typeText}</div>
            ${detail ? `<div class="noti-detail">${detail}</div>` : ""}
            ${previousInfo}
            <div class="noti-time">${timeText}</div>
          </div>
          <div class="noti-side">
            <div class="noti-amount">${amount}</div>
            <button class="noti-delete" type="button" onclick="deleteAdminNotification('${notification.id}')" title="Xóa thông báo">🗑️</button>
          </div>
        </div>
      `;
          })
          .join("");
      }

      function renderRoomNotification(notification) {
        const isRoom = notification.type === "room_deleted";
        const unread = notification.read !== true;
        const time =
          notification.createdAt?.toDate?.().toLocaleString("vi-VN", {
            hour: "2-digit",
            minute: "2-digit",
            day: "2-digit",
            month: "2-digit",
          }) || "";
        const months = (notification.months || [])
          .map((month) => month.split("-").reverse().join("/"))
          .join(", ");
        const what = isRoom
          ? "phòng"
          : `${notification.count > 1 ? notification.count + " " : ""}hóa đơn phòng`;
        const lines = [
          `Phòng: ${notification.roomName || "—"}`,
          months && `Tháng: ${months}`,
          !isRoom && `Đã thu: ${formatMoney(notification.paidAmount)}`,
          "Khôi phục trong Thùng rác tiền phòng",
        ]
          .filter(Boolean)
          .map((line) => `<div>${escapeHtml(line)}</div>`)
          .join("");

        return `
        <div class="noti-item${unread ? " is-unread" : ""}" data-noti-id="${notification.id}"${unread ? ' role="button" tabindex="0"' : ""}>
          <div class="noti-icon">🗑️</div>
          <div class="noti-body">
            <div class="noti-title"><strong>${escapeHtml(notification.accountName || "Tài khoản")}</strong> đã xóa ${what}</div>
            <div class="noti-detail">${lines}</div>
            <div class="noti-time">${time}</div>
          </div>
          <div class="noti-side">
            <div class="noti-amount">${isRoom ? "" : formatMoney(notification.amount)}</div>
            <button class="noti-delete" type="button" onclick="deleteAdminNotification('${notification.id}')" title="Xóa thông báo">🗑️</button>
          </div>
        </div>
      `;
      }

      window.deleteAdminNotification = async function (id) {
        if (!db || !isAppUnlocked || currentAccountRole !== "admin") {
          return;
        }

        const confirmed = await window.showAppDialog({
          title: "Xóa thông báo?",
          message: "Bạn có chắc muốn xóa thông báo này không?",
          type: "danger",
          confirm: true,
          confirmText: "Xóa",
          cancelText: "Hủy",
        });

        if (!confirmed) return;

        try {
          await deleteDoc(doc(db, "notifications", id));
        } catch (error) {
          console.error("Delete notification error:", error);

          await window.showAppDialog({
            title: "Không thể xóa thông báo",
            message: error.message || "Lỗi không xác định.",
            type: "error",
          });
        }
      };

      /* =====================================
   DELETE ALL ADMIN NOTIFICATIONS
===================================== */

      window.deleteAllAdminNotifications = async function () {
        if (!db || !isAppUnlocked || currentAccountRole !== "admin") {
          return;
        }

        if (!adminNotifications.length) return;

        const confirmed = await window.showAppDialog({
          title: "Xóa tất cả thông báo?",
          message:
            "Bạn có chắc muốn xóa toàn bộ " +
            adminNotifications.length +
            " thông báo không?\n\nThao tác này không thể hoàn tác.",
          type: "danger",
          confirm: true,
          confirmText: "Xóa tất cả",
          cancelText: "Hủy",
        });

        if (!confirmed) return;

        try {
          const batch = writeBatch(db);

          adminNotifications.forEach((notification) => {
            batch.delete(doc(db, "notifications", notification.id));
          });

          await batch.commit();

          await window.showAppDialog({
            title: "Đã xóa thông báo",
            message: "Toàn bộ thông báo đã được xóa.",
            type: "success",
          });
        } catch (error) {
          console.error("Delete all notifications error:", error);

          await window.showAppDialog({
            title: "Không thể xóa thông báo",
            message: error.message || "Lỗi không xác định.",
            type: "error",
          });
        }
      };

      // Bấm vào một thông báo chưa đọc thì đánh dấu đã đọc riêng thông báo đó.
      // Firestore cập nhật ngay trên máy nên viền sáng và chấm đỏ đổi liền.
      async function markAdminNotificationRead(id) {
        if (!db || !isAppUnlocked || currentAccountRole !== "admin") return;

        const notification = adminNotifications.find((item) => item.id === id);
        if (!notification || notification.read === true) return;

        try {
          await updateDoc(doc(db, "notifications", id), {
            read: true,
            readAt: serverTimestamp(),
          });
        } catch (error) {
          console.error("Mark notification read error:", error);
        }
      }

      const notificationList = document.getElementById("adminNotificationList");

      notificationList.addEventListener("click", (event) => {
        if (event.target.closest(".noti-delete")) return;
        const item = event.target.closest("[data-noti-id]");
        if (item) void markAdminNotificationRead(item.dataset.notiId);
      });

      notificationList.addEventListener("keydown", (event) => {
        if (event.key !== "Enter" && event.key !== " ") return;
        if (!event.target.matches("[data-noti-id]")) return;
        event.preventDefault();
        void markAdminNotificationRead(event.target.dataset.notiId);
      });

      window.markAllAdminNotificationsRead = async function () {
        if (!db || !isAppUnlocked || currentAccountRole !== "admin") {
          return;
        }

        try {
          const unread = adminNotifications.filter(
            (item) => item.read !== true,
          );

          if (!unread.length) return;

          const batch = writeBatch(db);

          unread.forEach((notification) => {
            batch.update(doc(db, "notifications", notification.id), {
              read: true,
              readAt: serverTimestamp(),
            });
          });

          await batch.commit();
        } catch (error) {
          console.error("Mark notifications read error:", error);
        }
      };

      function stopAdminNotificationListener() {
        if (unsubscribeAdminNotifications) {
          unsubscribeAdminNotifications();
          unsubscribeAdminNotifications = null;
        }

        adminNotifications = [];
        updateAdminNotificationUI();
        renderAdminNotifications();
      }

      /* =====================================
   START ADMIN NOTIFICATION LISTENER
===================================== */

      function startAdminNotificationListener() {
        if (
          !db ||
          !isAppUnlocked ||
          !currentAccountId ||
          currentAccountRole !== "admin" ||
          unsubscribeAdminNotifications
        ) {
          updateAdminNotificationUI();
          return;
        }

        const notificationsRef = collection(db, "notifications");

        unsubscribeAdminNotifications = onSnapshot(
          notificationsRef,
          (snapshot) => {
            if (!isAppUnlocked || currentAccountRole !== "admin") {
              return;
            }

            adminNotifications = snapshot.docs
              .map((item) => ({
                id: item.id,
                ...item.data(),
              }))
              .filter((item) =>
                [
                  "transaction_added",
                  "transaction_edited",
                  "transaction_deleted",
                  "bill_deleted",
                  "room_deleted",
                ].includes(item.type),
              )
              .sort((a, b) => {
                const aTime = a.createdAt?.toMillis?.() || 0;

                const bTime = b.createdAt?.toMillis?.() || 0;

                return bTime - aTime;
              });

            renderAdminNotifications();
            updateAdminNotificationUI();
          },
          (error) => {
            console.error("Admin notification listener error:", error);
          },
        );
      }

      /* =====================================
   REALTIME LISTENER
===================================== */

      async function startRealtimeListener() {
        void refreshReminders();
        if (
          !db ||
          !isAppUnlocked ||
          !currentAccountId ||
          unsubscribeTransactions
        ) {
          return;
        }

        const transactionsRef = getAccountTransactionsRef();

        unsubscribeTransactions = onSnapshot(
          transactionsRef,
          (snapshot) => {
            if (!isAppUnlocked) return;

            transactions = snapshot.docs.map((item) => ({
              id: item.id,
              ...item.data(),
            }));

            transactions.sort((a, b) =>
              String(b.date || "").localeCompare(String(a.date || "")),
            );

            renderEverything();

            setFirebaseStatus("● Đã kết nối Firebase", "ok");
          },
          (error) => {
            console.error("Firestore listener error:", error);

            setFirebaseStatus("● Lỗi Firestore", "error");

            window.showAppDialog({
              title: "Lỗi tải dữ liệu",
              message:
                "Không thể đọc dữ liệu từ Firestore.\n\n" +
                (error.message || "Lỗi không xác định."),
              type: "error",
            });
          },
        );
      }

      /* =====================================
   UNLOCK ACCOUNT
===================================== */

      async function unlockApp() {
        if (!db || !currentAccountId || lockActionInProgress) {
          return;
        }

        lockActionInProgress = true;

        const submitButton = document.getElementById("lockSubmitBtn");
        const idleText = submitButton.textContent;
        submitButton.disabled = true;
        submitButton.textContent = "Đang mở khóa...";
        document.getElementById("lockError").textContent = "";
        const slowTimer = setTimeout(() => {
          document.getElementById("lockError").textContent =
            "Mạng đang yếu, vui lòng chờ thêm hoặc tải lại trang.";
        }, 10000);
        const resetButton = () => {
          clearTimeout(slowTimer);
          submitButton.disabled = false;
          submitButton.textContent = isSettingUpPassword
            ? idleText
            : "Mở khóa";
        };

        try {
          const password = document.getElementById("lockPassword").value;

          if (password.length < 4) {
            document.getElementById("lockError").textContent =
              "Mật khẩu cần có ít nhất 4 ký tự.";

            return;
          }

          const enteredHash = await hashPassword(password);

          if (isSettingUpPassword) {
            await setDoc(
              getAccountLockRef(),
              {
                passwordHash: enteredHash,
                updatedAt: serverTimestamp(),
              },
              { merge: true },
            );

            lockPasswordHash = enteredHash;

            lockConfigExists = true;

            isSettingUpPassword = false;
          } else {
            if (enteredHash !== lockPasswordHash) {
              document.getElementById("lockError").textContent =
                "Mật khẩu không chính xác. Vui lòng thử lại.";

              document.getElementById("lockPassword").value = "";

              return;
            }
          }
          isAppUnlocked = true;
          setAdminSession(null);

          // =====================================
          // LOAD ACCOUNT CATEGORIES
          // =====================================

          // Tải cùng lúc những thứ cần để hiện màn hình
          await Promise.all([
            loadAccountCategories(),
            loadAccountBanks(),
            loadSharedDateFilter(),
            loadAccounts(),
          ]);
          refreshCategoryUI();
          // =====================================
          // UPDATE LAST LOGIN
          // =====================================

          // Chạy ngầm: mạng chậm cũng không phải đứng chờ
          void updateDoc(doc(db, "accounts", currentAccountId), {
            lastLoginAt: serverTimestamp(),
          }).catch((error) => console.error("Last login error:", error));

          // Refresh Admin Account Management after successful unlock
          applyFeatureVisibility();
          void renderAdminAccountSettings();

          lockExpiry = Date.now() + LOCK_DURATION_MS;

          localStorage.setItem(LOCK_EXPIRY_KEY, String(lockExpiry));

          clearTimeout(slowTimer);
          document.getElementById("lockError").textContent = "";
          hideLockScreen();

          updateCurrentAccountButton();
          restoreLastPage();

          startLockCountdown();

          await startRealtimeListener();
          startAdminNotificationListener();

          // Tải dữ liệu phòng ngay sau khi mở khóa
          // để Dashboard có thể thống kê tiền đã nhận.
          await loadRoomRentData();
        } catch (error) {
          console.error("App Lock error:", error);

          document.getElementById("lockError").textContent =
            "Không thể xác thực hoặc lưu mật khẩu trên Firebase.\n" +
            (error.message || "Vui lòng kiểm tra Firestore Rules.");
        } finally {
          resetButton();
          lockActionInProgress = false;
        }
      }

      /* =====================================
   LOCK CURRENT ACCOUNT
===================================== */

      window.lockApp = async function (showMessage = false) {
        if (lockActionInProgress) return;
        setAdminSession(null);

        isAppUnlocked = false;
        lockExpiry = 0;

        clearInterval(lockTimer);
        lockTimer = null;

        localStorage.removeItem(LOCK_EXPIRY_KEY);
        localStorage.removeItem(SELECTED_ACCOUNT_KEY);

        stopRealtimeListener();
        stopAdminNotificationListener();
        clearSensitiveUI();

        // Xóa Account hiện tại để lần mở tiếp theo
        // phải chọn Account lại.
        currentAccountId = null;
        currentAccountName = "";
        currentAccountRole = "user";

        lockPasswordHash = null;
        lockConfigExists = false;

        updateCurrentAccountButton();

        // Quay về màn hình chọn Account
        showAccountScreen(false);

        await loadAccounts();
        renderAccountList();

        setFirebaseStatus("● Chọn tài khoản", "");
      };
      /* =====================================
   SHARED DATE FILTER
===================================== */

      const SHARED_DATE_FILTER_KEY = "money_log_shared_date_filter";

      function getSharedDateFilterStorageKey() {
        return `${SHARED_DATE_FILTER_KEY}_${currentAccountId || "default"}`;
      }

      function getDefaultSharedDateRange() {
        return {
          from: getCurrentMonth() + "-01",
          to: getToday(),
        };
      }

      function getSharedDateFilterDocRef() {
        if (!db || !currentAccountId) return null;

        return doc(db, "accounts", currentAccountId, "settings", "preferences");
      }

      async function loadSharedDateFilter() {
        const defaultRange = getDefaultSharedDateRange();

        let from = defaultRange.from;
        let to = defaultRange.to;

        try {
          const ref = getSharedDateFilterDocRef();

          if (ref) {
            const snap = await getDoc(ref);

            if (snap.exists()) {
              const data = snap.data();

              // Giữ "Từ ngày" đã lưu
              from = data.dateFilterFrom || from;

              // "Đến ngày" luôn lấy ngày hôm nay
              to = getToday();
            }
          }
        } catch (error) {
          console.warn("Cannot load shared date filter from Firebase:", error);

          // Fallback localStorage
          try {
            const raw = localStorage.getItem(getSharedDateFilterStorageKey());

            if (raw) {
              const saved = JSON.parse(raw);

              from = saved?.from || from;

              // Không lấy "to" cũ nữa → luôn dùng hôm nay
              to = getToday();
            }
          } catch (localError) {
            console.warn(
              "Cannot load shared date filter from localStorage:",
              localError,
            );
          }
        }

        const dashboardFrom = document.getElementById("dashboardFilterFrom");

        const dashboardTo = document.getElementById("dashboardFilterTo");

        const transactionFrom = document.getElementById("filterFrom");

        const transactionTo = document.getElementById("filterTo");

        if (dashboardFrom) {
          dashboardFrom.value = from;
        }

        if (dashboardTo) {
          dashboardTo.value = to;
        }

        if (transactionFrom) {
          transactionFrom.value = from;
        }

        if (transactionTo) {
          transactionTo.value = to;
        }

        updateDashboardDateLabels();
      }

      async function saveSharedDateFilter(from, to) {
        if (!currentAccountId) return;

        /*
         * =====================================
         * SAVE TO LOCALSTORAGE FIRST
         * =====================================
         *
         * Giữ lại fallback local để nếu Firebase
         * lỗi/offline thì date hiện tại vẫn không mất.
         */
        try {
          localStorage.setItem(
            getSharedDateFilterStorageKey(),
            JSON.stringify({
              from,
              to,
            }),
          );
        } catch (error) {
          console.warn(
            "Cannot save shared date filter to localStorage:",
            error,
          );
        }

        /*
         * =====================================
         * SAVE TO FIREBASE
         * =====================================
         */
        try {
          const ref = getSharedDateFilterDocRef();

          if (!ref) return;

          await setDoc(
            ref,
            {
              dateFilterFrom: from,
              dateFilterTo: to,
              dateFilterUpdatedAt: serverTimestamp(),
            },
            {
              merge: true,
            },
          );
        } catch (error) {
          console.warn("Cannot save shared date filter to Firebase:", error);
        }
      }

      function updateDashboardDateLabels() {
        const from =
          document.getElementById("dashboardFilterFrom")?.value || "";

        const to = document.getElementById("dashboardFilterTo")?.value || "";

        const label = formatSharedDateRange(from, to);

        const categorySubtitle = document.getElementById(
          "categoryDateRangeLabel",
        );

        const sourceSubtitle = document.getElementById("sourceDateRangeLabel");

        if (categorySubtitle) {
          categorySubtitle.textContent = label;
        }

        if (sourceSubtitle) {
          sourceSubtitle.textContent = label;
        }
      }

      function formatSharedDateRange(from, to) {
        if (!from && !to) {
          return "Tất cả thời gian";
        }

        if (from && to) {
          return `${formatDate(from)} → ${formatDate(to)}`;
        }

        if (from) {
          return `Từ ${formatDate(from)}`;
        }

        return `Đến ${formatDate(to)}`;
      }

      // Tab để mở qua ngày mới: quay lại thì "Đến ngày" tự nhảy sang hôm nay.
      let lastSeenDay = getToday();

      document.addEventListener("visibilitychange", () => {
        if (
          document.visibilityState !== "visible" ||
          lastSeenDay === getToday()
        )
          return;

        lastSeenDay = getToday();

        ["dashboardFilterTo", "filterTo", "trashTo"].forEach((id) => {
          const input = document.getElementById(id);
          if (input?.value) input.value = lastSeenDay;
        });

        updateDashboardDateLabels();

        if (isAppUnlocked) {
          renderEverything();
          renderTrashTool();
        }
      });

      async function applySharedDateFilter(source) {
        let from = "";
        let to = "";

        if (source === "dashboard") {
          from = document.getElementById("dashboardFilterFrom")?.value || "";

          to = document.getElementById("dashboardFilterTo")?.value || "";
        } else {
          from = document.getElementById("filterFrom")?.value || "";

          to = document.getElementById("filterTo")?.value || "";
        }

        /*
         * Nếu ngày bắt đầu > ngày kết thúc
         * thì không áp dụng.
         */
        if (from && to && from > to) {
          return;
        }

        const dashboardFrom = document.getElementById("dashboardFilterFrom");

        const dashboardTo = document.getElementById("dashboardFilterTo");

        const transactionFrom = document.getElementById("filterFrom");

        const transactionTo = document.getElementById("filterTo");

        /*
         * Sync Dashboard + Transactions
         */
        if (dashboardFrom) {
          dashboardFrom.value = from;
        }

        if (dashboardTo) {
          dashboardTo.value = to;
        }

        if (transactionFrom) {
          transactionFrom.value = from;
        }

        if (transactionTo) {
          transactionTo.value = to;
        }

        /*
         * Save Firebase
         */
        await saveSharedDateFilter(from, to);

        updateDashboardDateLabels();

        renderDashboard();
        renderTransactions();
        renderCategoryList();
        renderSourceList();
      }
      /* =====================================
   ACCOUNT LOCK INITIALIZATION
===================================== */

      async function initializeAccountLock() {
        if (!db || !currentAccountId) {
          return;
        }

        try {
          const lockDoc = await getDoc(getAccountLockRef());

          lockPasswordHash = lockDoc.exists()
            ? lockDoc.data().passwordHash || null
            : null;

          lockConfigExists = Boolean(lockPasswordHash);

          if (!lockConfigExists) {
            localStorage.removeItem(LOCK_EXPIRY_KEY);

            isSettingUpPassword = true;

            showLockScreen("Hãy tạo mật khẩu khóa ứng dụng cho tài khoản này.", true);

            updateLockCountdown();

            setFirebaseStatus("● Tạo khóa ứng dụng", "");

            return;
          }

          isSettingUpPassword = false;

          const savedLockExpiry = Number(
            localStorage.getItem(LOCK_EXPIRY_KEY) || 0,
          );

          if (savedLockExpiry > Date.now()) {
            /*
    Vẫn còn thời gian unlock
    → giữ nguyên trạng thái.
  */
            isAppUnlocked = true;
            lockExpiry = savedLockExpiry;

            hideLockScreen();
            updateCurrentAccountButton();
            startLockCountdown();

            setFirebaseStatus("● Đã kết nối Firebase", "ok");

            return;
          }

          /*
  Đã hết thời gian unlock
  → lock lại.
*/
          isAppUnlocked = false;
          lockExpiry = 0;

          localStorage.removeItem(LOCK_EXPIRY_KEY);

          showLockScreen(false);
          updateLockCountdown();

          setFirebaseStatus("● Đã khóa ứng dụng", "");
        } catch (error) {
          console.error("Account App Lock initialization error:", error);

          setFirebaseStatus("● Lỗi khóa ứng dụng", "error");

          showLockScreen(
            "Không thể kiểm tra khóa ứng dụng của tài khoản này.\n" +
              (error.message || ""),
          );
        }
      }

      function hideStartupScreen() {
        document.getElementById("appStartupScreen")?.classList.add("hidden");
      }
      /* =====================================
   ACCOUNT INITIALIZATION
===================================== */

      async function initializeAccounts() {
        if (!db) return;

        try {
          await loadAccounts();

          renderAccountList();

          /*
      ============================================
      RESTORE ACCOUNT SAU KHI F5 / RELOAD
      ============================================
    */

          // Phiên Admin đã hết giờ: không mở màn hình khóa của user đang xem
          if (
            adminSessionId &&
            Number(localStorage.getItem(LOCK_EXPIRY_KEY) || 0) <= Date.now()
          ) {
            setAdminSession(null);
            localStorage.removeItem(SELECTED_ACCOUNT_KEY);
          }

          const savedAccountId = localStorage.getItem(SELECTED_ACCOUNT_KEY);

          const savedLockExpiry = Number(
            localStorage.getItem(LOCK_EXPIRY_KEY) || 0,
          );

          const savedAccount = accounts.find(
            (account) => account.id === savedAccountId,
          );

          /*
      Có Account đã chọn trước đó
      → restore Account đó.
    */
          if (savedAccount) {
            currentAccountId = savedAccount.id;
            currentAccountName = savedAccount.name || "Tài khoản";
            currentAccountRole =
              savedAccount.role === "admin" ? "admin" : "user";

            lockPasswordHash = null;
            lockConfigExists = false;

            updateSettingsAccountName();
            updateCurrentAccountButton();

            /*
        Kiểm tra App Lock config trước.
      */
            const viaAdmin =
              Boolean(adminSessionId) &&
              adminSessionId !== currentAccountId &&
              savedLockExpiry > Date.now() &&
              accounts.some(
                (item) => item.id === adminSessionId && item.role === "admin",
              );

            if (viaAdmin) {
              const lockDoc = await getDoc(getAccountLockRef());
              lockPasswordHash = lockDoc.exists()
                ? lockDoc.data().passwordHash || null
                : null;
              lockConfigExists = Boolean(lockPasswordHash);
            } else {
              await initializeAccountLock();
            }

            /*
        Nếu thời gian unlock vẫn còn:
        → giữ nguyên trạng thái unlocked sau F5.
      */
            if (
              (lockConfigExists || viaAdmin) &&
              savedLockExpiry > Date.now()
            ) {
              isAppUnlocked = true;
              lockExpiry = savedLockExpiry;

              await loadAccountCategories();
              await loadAccountBanks();
              refreshCategoryUI();
              await loadSharedDateFilter();
              hideAccountScreen();
              hideLockScreen();

              updateCurrentAccountButton();
              startLockCountdown();

              await startRealtimeListener();
              startAdminNotificationListener();

              // Luôn tải dữ liệu tiền phòng khi khôi phục tài khoản.
              // Không phụ thuộc trang đang mở là Dashboard hay Quản lý tiền phòng.
              await loadRoomRentData();

              setFirebaseStatus("● Đã kết nối Firebase", "ok");

              return;
            }

            /*
        Nếu đã hết 8 tiếng:
        → lock lại và yêu cầu password.
      */
            if (
              lockConfigExists &&
              (!savedLockExpiry || savedLockExpiry <= Date.now())
            ) {
              isAppUnlocked = false;
              lockExpiry = 0;

              localStorage.removeItem(LOCK_EXPIRY_KEY);

              hideAccountScreen();
              showLockScreen(false);
              updateLockCountdown();

              updateCurrentAccountButton();

              setFirebaseStatus("● Đã khóa ứng dụng", "");

              return;
            }

            /*
        Account chưa có App Lock:
        initializeAccountLock() đã xử lý setup mode.
      */
            hideAccountScreen();

            return;
          }

          /*
      ============================================
      CHƯA CÓ ACCOUNT ĐƯỢC CHỌN
      ============================================
    */

          currentAccountId = null;
          currentAccountName = "";
          currentAccountRole = "user";

          lockPasswordHash = null;
          lockConfigExists = false;
          isAppUnlocked = false;
          lockExpiry = 0;

          localStorage.removeItem(LOCK_EXPIRY_KEY);

          updateCurrentAccountButton();

          showAccountScreen(false);

          await loadAccounts();
          renderAccountList();

          setFirebaseStatus("● Chọn tài khoản", "");
        } catch (error) {
          console.error("Account initialization error:", error);

          setFirebaseStatus("● Lỗi tài khoản", "error");

          document.getElementById("accountScreenError").textContent =
            "Không thể tải danh sách tài khoản.\n" + (error.message || "");
        } finally {
          hideStartupScreen();
        }
      }

      /* =====================================
   LOCK FORM
===================================== */

      document
        .getElementById("lockForm")
        .addEventListener("submit", async (event) => {
          event.preventDefault();

          await unlockApp();
        });

      /* =====================================
   CHANGE PASSWORD
===================================== */

      document
        .getElementById("changePasswordForm")
        .addEventListener("submit", async (event) => {
          event.preventDefault();

          if (!isAppUnlocked || !db || !currentAccountId) {
            return;
          }

          const currentPassword = document.getElementById(
            "currentLockPassword",
          ).value;

          const newPassword = document.getElementById("newLockPassword").value;

          const confirmation = document.getElementById(
            "confirmLockPassword",
          ).value;

          const button = document.getElementById("changePasswordBtn");

          if (newPassword.length < 4) {
            await window.showAppDialog({
              title: "Mật khẩu chưa hợp lệ",
              message: "Mật khẩu mới cần có ít nhất 4 ký tự.",
              type: "warning",
            });

            return;
          }

          if (newPassword !== confirmation) {
            await window.showAppDialog({
              title: "Mật khẩu không khớp",
              message: "Vui lòng nhập lại mật khẩu xác nhận.",
              type: "warning",
            });

            return;
          }

          button.disabled = true;
          button.textContent = "Đang cập nhật...";

          try {
            const currentHash = await hashPassword(currentPassword);

            if (currentHash !== lockPasswordHash) {
              await window.showAppDialog({
                title: "Sai mật khẩu hiện tại",
                message: "Mật khẩu hiện tại không chính xác.",
                type: "error",
              });

              return;
            }

            const newHash = await hashPassword(newPassword);

            await setDoc(
              getAccountLockRef(),
              {
                passwordHash: newHash,
                updatedAt: serverTimestamp(),
              },
              { merge: true },
            );

            lockPasswordHash = newHash;

            document.getElementById("changePasswordForm").reset();

            await window.showAppDialog({
              title: "Đổi mật khẩu thành công",
              message:
                'Mật khẩu khóa ứng dụng của tài khoản "' +
                currentAccountName +
                '" đã được cập nhật.',
              type: "success",
            });
          } catch (error) {
            console.error("Change App Lock password error:", error);

            await window.showAppDialog({
              title: "Không thể đổi mật khẩu",
              message:
                "Không thể cập nhật mật khẩu trên Firebase.\n\n" +
                (error.message || "Lỗi không xác định."),
              type: "error",
            });
          } finally {
            button.disabled = false;
            button.textContent = "Cập nhật mật khẩu";
          }
        });

      /* =====================================
   MONEY INPUT HELPERS
===================================== */

      // Chuyển số tiền nhập vào thành number để lưu Firebase.
      // Dấu . và , được xem là dấu phân cách hàng nghìn.
      function parseMoneyInput(value) {
        const normalized = String(value ?? "")
          .trim()
          .replace(/[.,\s]/g, "");

        if (!normalized || !/^\d+$/.test(normalized)) {
          return NaN;
        }

        return Number(normalized);
      }

      // Định dạng số tiền: 1500000 -> 1.500.000
      function formatMoneyInput(value) {
        const amount = parseMoneyInput(value);

        if (!Number.isSafeInteger(amount)) {
          return "";
        }

        return amount.toLocaleString("vi-VN");
      }

      // Tự động định dạng khi nhập tiền.
      const transactionAmountInput =
        document.getElementById("transactionAmount");

      if (transactionAmountInput) {
        // Dùng text để cho phép nhập cả dấu . và ,
        transactionAmountInput.type = "text";
        transactionAmountInput.inputMode = "decimal";

        transactionAmountInput.addEventListener("input", function () {
          const input = this;
          const oldValue = input.value;
          const oldPosition = input.selectionStart ?? oldValue.length;

          // Đếm số chữ số trước vị trí con trỏ.
          const digitsBeforeCursor = oldValue
            .slice(0, oldPosition)
            .replace(/\D/g, "").length;

          // Chỉ giữ lại chữ số, sau đó thêm dấu phân cách.
          const digits = oldValue.replace(/\D/g, "");
          const formatted = digits
            ? Number(digits).toLocaleString("vi-VN")
            : "";

          input.value = formatted;

          // Giữ vị trí con trỏ tương đối khi đang nhập.
          let newPosition = 0;
          let digitCount = 0;

          while (
            newPosition < formatted.length &&
            digitCount < digitsBeforeCursor
          ) {
            if (/\d/.test(formatted[newPosition])) {
              digitCount++;
            }
            newPosition++;
          }

          input.setSelectionRange(newPosition, newPosition);
        });
      }
      // Tự động định dạng số tiền chuyển khoản.
      const transferAmountInput = document.getElementById("transferAmount");

      if (transferAmountInput) {
        transferAmountInput.type = "text";
        transferAmountInput.inputMode = "numeric";

        transferAmountInput.addEventListener("input", function () {
          const input = this;
          const oldValue = input.value;
          const oldPosition = input.selectionStart ?? oldValue.length;

          const digitsBeforeCursor = oldValue
            .slice(0, oldPosition)
            .replace(/\D/g, "").length;

          const digits = oldValue.replace(/\D/g, "");

          const formatted = digits
            ? Number(digits).toLocaleString("vi-VN")
            : "";

          input.value = formatted;

          let newPosition = 0;
          let digitCount = 0;

          while (
            newPosition < formatted.length &&
            digitCount < digitsBeforeCursor
          ) {
            if (/\d/.test(formatted[newPosition])) {
              digitCount++;
            }

            newPosition++;
          }

          input.setSelectionRange(newPosition, newPosition);
        });
      }
      /* =====================================
   CREATE ADMIN NOTIFICATION
===================================== */

      async function createAdminTransactionNotification(
        eventType,
        transactionId,
        transaction,
        previousTransaction = null,
      ) {
        // Admin tự thao tác thì không thông báo
        if (
          !db ||
          !currentAccountId ||
          currentAccountRole === "admin" ||
          isAdminViewing()
        ) {
          return;
        }

        const sourceLabel = (item) =>
          item.type === "transfer"
            ? getSourceLabel(item.fromSource, item.fromBankId) +
              " → " +
              getSourceLabel(item.toSource, item.toBankId)
            : getSourceLabel(item.source, item.bankId);

        try {
          await addDoc(collection(db, "notifications"), {
            type: eventType,

            accountId: currentAccountId,
            accountName: currentAccountName || "Tài khoản",

            transactionId,

            transactionType: transaction.type || "income",

            amount: Number(transaction.amount || 0),

            category: transaction.category || "",
            source: transaction.source || "",
            sourceLabel: sourceLabel(transaction),
            borrower: transaction.borrower || "",
            dueDate: transaction.dueDate || "",
            loanKind: !transaction.loanId
              ? ""
              : transaction.toSource === "loan"
                ? "lend"
                : "repay",
            note: transaction.note || "",
            date: transaction.date || "",

            // Chỉ có dữ liệu này khi sửa giao dịch
            previous: previousTransaction
              ? {
                  type: previousTransaction.type || "income",
                  amount: Number(previousTransaction.amount || 0),
                  category: previousTransaction.category || "",
                  source: previousTransaction.source || "",
                  sourceLabel: sourceLabel(previousTransaction),
                  borrower: previousTransaction.borrower || "",
                  dueDate: previousTransaction.dueDate || "",
                  note: previousTransaction.note || "",
                  date: previousTransaction.date || "",
                }
              : null,

            read: false,
            createdAt: serverTimestamp(),
          });
        } catch (error) {
          // Không làm mất trạng thái thành công của giao dịch
          console.error("Create admin notification error:", error);
        }
      }
      function updateTransferToSource() {
        const from = document.getElementById("transferFrom");
        const to = document.getElementById("transferTo");

        if (!from || !to) return;

        // Không cho chọn trùng nguồn chuyển; chuyển giữa 2 ngân hàng thì được
        [...to.options].forEach(
          (option) => (option.disabled = option.value === from.value),
        );
        if (to.value === from.value || to.selectedIndex < 0)
          to.value =
            [...to.options].find((option) => !option.disabled)?.value || "";
      }
      /* =====================================
   TRANSFER
===================================== */

      window.openTransferModal = function (id = null) {
        editingTransferId = id;

        const modal = document.getElementById("transferModal");

        if (!modal) return;

        if (id) {
          const transaction = transactions.find((item) => item.id === id);

          if (!transaction) return;

          document.getElementById("transferModalTitle").textContent =
            "✏️ Sửa chuyển tiền";

          document.getElementById("transferDate").value =
            transaction.date || "";

          document.getElementById("transferAmount").value =
            transaction.amount != null
              ? formatMoneyInput(transaction.amount)
              : "";

          fillSourceSelect(
            "transferFrom",
            sourceValue(transaction.fromSource, transaction.fromBankId),
          );

          fillSourceSelect(
            "transferTo",
            sourceValue(transaction.toSource || "bank", transaction.toBankId),
          );

          document.getElementById("transferNote").value =
            transaction.note || "";
        } else {
          document.getElementById("transferModalTitle").textContent =
            "↔ Chuyển tiền";

          document.getElementById("transferDate").value = getToday();

          document.getElementById("transferAmount").value = "";

          fillSourceSelect("transferFrom", "cash");

          const firstBank = accountBanks.find((bank) => !bank.hidden);
          fillSourceSelect("transferTo", sourceValue("bank", firstBank?.id));

          document.getElementById("transferNote").value = "";
        }

        modal.classList.add("show");
        updateTransferToSource();
      };
      document
        .getElementById("transferFrom")
        ?.addEventListener("change", updateTransferToSource);

      window.closeTransferModal = function () {
        editingTransferId = null;

        const modal = document.getElementById("transferModal");

        if (modal) {
          modal.classList.remove("show");
        }
      };

      window.saveTransfer = async function () {
        if (!db) {
          await window.showAppDialog({
            title: "Chưa kết nối Firebase",
            message:
              "Firebase chưa được kết nối. Vui lòng kiểm tra và thử lại.",
            type: "error",
          });

          return;
        }

        if (!currentAccountId || !isAppUnlocked) {
          await window.showAppDialog({
            title: "Tài khoản đang khóa",
            message: "Vui lòng mở khóa tài khoản trước khi chuyển tiền.",
            type: "warning",
          });

          return;
        }

        const date = document.getElementById("transferDate").value;

        const amountInput = document
          .getElementById("transferAmount")
          .value.trim();

        const amount = parseMoneyInput(amountInput);

        if (needsBankPick("transferFrom", "transferTo")) {
          await askBankPick();
          return;
        }

        const { source: fromSource, bankId: fromBankId } = parseSourceValue(
          document.getElementById("transferFrom").value,
        );

        const { source: toSource, bankId: toBankId } = parseSourceValue(
          document.getElementById("transferTo").value,
        );

        const note = document.getElementById("transferNote").value.trim();

        if (!date) {
          await window.showAppDialog({
            title: "Thiếu ngày",
            message: "Vui lòng chọn ngày chuyển tiền.",
            type: "warning",
          });

          return;
        }

        if (
          amountInput === "" ||
          !Number.isSafeInteger(amount) ||
          amount <= 0
        ) {
          await window.showAppDialog({
            title: "Số tiền không hợp lệ",
            message: "Vui lòng nhập số tiền nguyên lớn hơn 0.",
            type: "warning",
          });

          return;
        }

        if (
          sourceValue(fromSource, fromBankId) ===
          sourceValue(toSource, toBankId)
        ) {
          await window.showAppDialog({
            title: "Nguồn tiền không hợp lệ",
            message: "Nguồn chuyển và nguồn nhận phải khác nhau.",
            type: "warning",
          });

          return;
        }

        const data = {
          type: "transfer",
          amount: Math.round(amount),
          date,
          fromSource,
          fromBankId,
          toSource,
          toBankId,
          fundType:
            transactions.find((item) => item.id === editingTransferId)
              ?.fundType || "personal",
          note,
          updatedAt: serverTimestamp(),
        };

        const saveButton = document.getElementById("saveTransferBtn");

        saveButton.disabled = true;
        saveButton.textContent = "Đang lưu...";

        try {
          if (editingTransferId) {
            const previousTransaction = transactions.find(
              (item) => item.id === editingTransferId,
            );

            await updateDoc(getAccountTransactionRef(editingTransferId), data);

            await createAdminTransactionNotification(
              "transaction_edited",
              editingTransferId,
              data,
              previousTransaction || null,
            );
          } else {
            const transactionRef = await addDoc(getAccountTransactionsRef(), {
              ...data,
              createdAt: serverTimestamp(),
            });

            await createAdminTransactionNotification(
              "transaction_added",
              transactionRef.id,
              data,
            );
          }

          const wasEditing = Boolean(editingTransferId);
          closeTransferModal();

          await window.showAppDialog({
            title: "Lưu thành công",
            message: wasEditing
              ? "Chuyển tiền đã được cập nhật."
              : "Chuyển tiền đã được lưu.",
            type: "success",
          });
        } catch (error) {
          console.error("Save transfer error:", error);

          await window.showAppDialog({
            title: "Không thể lưu",
            message:
              "Đã xảy ra lỗi khi lưu chuyển tiền.\n\n" +
              (error.message || "Lỗi không xác định."),
            type: "error",
          });
        } finally {
          saveButton.disabled = false;
          saveButton.textContent = "Lưu chuyển tiền";
        }
      };
      /* =====================================
   SAVE TRANSACTION
===================================== */

      window.saveTransaction = async function () {
        if (!db) {
          await window.showAppDialog({
            title: "Chưa kết nối Firebase",
            message:
              "Firebase chưa được kết nối. Vui lòng kiểm tra kết nối và thử lại.",
            type: "error",
          });
          return;
        }

        const date = document.getElementById("transactionDate").value;

        const amountInput = document
          .getElementById("transactionAmount")
          .value.trim();

        const amount = parseMoneyInput(amountInput);

        const note = document.getElementById("transactionNote").value.trim();

        if (needsBankPick("transactionSource")) {
          await askBankPick();
          return;
        }
        const { source, bankId } = parseSourceValue(
          document.getElementById("transactionSource").value,
        );

        const incomeKind =
          currentTransactionType === "income"
            ? document.getElementById("transactionIncomeKind")?.value ||
              "normal"
            : "normal";

        const category =
          currentTransactionType === "expense"
            ? document.getElementById("transactionCategory").value
            : "";
        const fundType =
          currentTransactionType === "expense"
            ? document.getElementById("transactionFund")?.value || "personal"
            : incomeKind === "rent"
              ? "rent"
              : "personal";
        // =====================================
        // TIỀN TRỌ LUÔN VÀO NGÂN HÀNG
        // =====================================
        // if (currentTransactionType === "income" && incomeKind === "rent") {
        //   source = "bank";
        // }

        if (!date) {
          await window.showAppDialog({
            title: "Thiếu ngày giao dịch",
            message: "Vui lòng chọn ngày cho giao dịch.",
            type: "warning",
          });
          return;
        }

        if (
          amountInput === "" ||
          !Number.isSafeInteger(amount) ||
          amount <= 0
        ) {
          await window.showAppDialog({
            title: "Số tiền không hợp lệ",
            message: "Vui lòng nhập số tiền nguyên lớn hơn 0.",
            type: "warning",
          });
          return;
        }

        const data = {
          type: currentTransactionType,
          amount: Math.round(amount),
          date,
          category,
          source,
          bankId,
          incomeKind,
          fundType,
          note,
          updatedAt: serverTimestamp(),
        };

        const saveButton = document.getElementById("saveTransactionBtn");

        saveButton.disabled = true;
        saveButton.textContent = "Đang lưu...";

        try {
          if (!currentAccountId || !isAppUnlocked) {
            await window.showAppDialog({
              title: "Tài khoản đang khóa",
              message: "Vui lòng mở khóa tài khoản trước khi lưu giao dịch.",
              type: "warning",
            });

            return;
          }

          if (editingId) {
            // =====================================
            // EDIT
            // =====================================

            const transactionId = editingId;

            const previousTransaction = transactions.find(
              (item) => item.id === transactionId,
            );

            await updateDoc(getAccountTransactionRef(transactionId), data);

            await createAdminTransactionNotification(
              "transaction_edited",
              transactionId,
              data,
              previousTransaction || null,
            );
          } else {
            // =====================================
            // ADD
            // =====================================

            const transactionRef = await addDoc(getAccountTransactionsRef(), {
              ...data,
              createdAt: serverTimestamp(),
            });
            completeRecurringPending();

            await createAdminTransactionNotification(
              "transaction_added",
              transactionRef.id,
              data,
            );
          }

          const wasEditing = Boolean(editingId);
          closeModal();

          await window.showAppDialog({
            title: "Lưu thành công",
            message: wasEditing
              ? "Giao dịch đã được cập nhật thành công."
              : "Giao dịch mới đã được lưu thành công.",
            type: "success",
          });
        } catch (error) {
          console.error("Save transaction error:", error);

          await window.showAppDialog({
            title: "Không thể lưu giao dịch",
            message:
              "Đã xảy ra lỗi khi lưu giao dịch.\n\n" +
              (error.message || "Lỗi không xác định."),
            type: "error",
          });
        } finally {
          saveButton.disabled = false;
          saveButton.textContent = "Lưu giao dịch";
        }
      };

      /* =====================================
   DELETE TRANSACTION
===================================== */

      window.deleteTransaction = async function (id) {
        if (!db) {
          await window.showAppDialog({
            title: "Chưa kết nối Firebase",
            message: "Không thể xóa vì Firebase chưa được kết nối.",
            type: "error",
          });
          return;
        }

        if (!currentAccountId || !isAppUnlocked) {
          await window.showAppDialog({
            title: "Tài khoản đang khóa",
            message: "Vui lòng mở khóa tài khoản trước khi xóa giao dịch.",
            type: "warning",
          });
          return;
        }

        const transaction = transactions.find((item) => item.id === id);

        if (!transaction) {
          await window.showAppDialog({
            title: "Không tìm thấy giao dịch",
            message: "Giao dịch này có thể đã bị xóa hoặc không còn tồn tại.",
            type: "warning",
          });
          return;
        }

        if (
          transaction.toSource === "loan" &&
          transactions.some(
            (item) => item.loanId === transaction.loanId && item.id !== id,
          )
        ) {
          await window.showAppDialog({
            title: "Khoản này đã có thu nợ",
            message: "Vào mục Cho mượn và xóa cả khoản, để lịch sử không bị lệch.",
            type: "warning",
          });
          return;
        }

        const confirmed = await window.showAppDialog({
          title: "Xóa giao dịch?",
          message:
            "Bạn có chắc muốn xóa giao dịch này không?\n\n" +
            (transaction.note || transaction.category || "Giao dịch") +
            "\nLoại: " +
            (transaction.type === "transfer"
              ? "Chuyển tiền"
              : transaction.type === "income"
                ? "Thu"
                : "Chi") +
            "\nSố tiền: " +
            formatMoney(transaction.amount) +
            "\n\nGiao dịch sẽ vào thùng rác, Admin có thể khôi phục.",
          type: "danger",
          confirm: true,
          confirmText: "Xóa giao dịch",
          cancelText: "Hủy",
        });

        if (!confirmed) return;

        try {
          // Chuyển vào thùng rác, cùng định dạng với xóa hàng loạt
          const liveRef = getAccountTransactionRef(id);
          const snapshot = await getDoc(liveRef);
          if (!snapshot.exists()) {
            throw new Error("Giao dịch này không còn tồn tại.");
          }
          const batch = writeBatch(db);
          batch.set(doc(db, "accounts", currentAccountId, "trash", id), {
            data: snapshot.data(),
            deletedAt: serverTimestamp(),
            deletedByName: actorName(),
          });
          batch.delete(liveRef);
          await batch.commit();

          // Tạo notification cho Admin
          await createAdminTransactionNotification(
            "transaction_deleted",
            id,
            transaction,
          );

          await window.showAppDialog({
            title: "Đã xóa giao dịch",
            message: "Giao dịch đã được chuyển vào thùng rác.",
            type: "success",
          });
        } catch (error) {
          console.error("Delete error:", error);

          await window.showAppDialog({
            title: "Không thể xóa giao dịch",
            message:
              "Đã xảy ra lỗi khi xóa giao dịch.\n\n" +
              (error.message || "Lỗi không xác định."),
            type: "error",
          });
        }
      };

      /* =====================================
         EDIT TRANSACTION
      ===================================== */

      window.editTransaction = function (id) {
        const transaction = transactions.find((item) => item.id === id);

        if (!transaction) return;

        if (transaction.loanId) {
          const features =
            accounts.find((account) => account.id === currentAccountId)?.features || {};
          if (features.loans === false) {
            void window.showAppDialog({
              title: "Mục Cho mượn đang tắt",
              message: "Nhờ Admin bật lại để sửa khoản này.",
              type: "warning",
            });
            return;
          }
          window.switchPage("loans");
          window.openLoanDetail(transaction.loanId);
          return;
        }

        // Transfer có modal riêng
        if (transaction.type === "transfer") {
          openTransferModal(id);
          return;
        }

        editingId = id;
        editingTransferId = null;

        currentTransactionType = transaction.type || "income";

        document.getElementById("modalTitle").textContent = "✏️ Sửa giao dịch";

        document.getElementById("transactionDate").value =
          transaction.date || "";

        document.getElementById("transactionAmount").value =
          transaction.amount != null
            ? formatMoneyInput(transaction.amount)
            : "";

        document.getElementById("transactionNote").value =
          transaction.note || "";

        fillSourceSelect(
          "transactionSource",
          sourceValue(transaction.source, transaction.bankId),
        );

        // =====================================
        // LOAD LOẠI KHOẢN THU
        // =====================================
        const incomeKindSelect = document.getElementById(
          "transactionIncomeKind",
        );

        if (incomeKindSelect) {
          incomeKindSelect.value =
            transaction.type === "income"
              ? transaction.incomeKind || "normal"
              : "normal";
        }

        // =====================================
        // CATEGORY CHỈ CHO CHI
        // =====================================
        // =====================================
        // CATEGORY CHỈ CHO CHI
        // =====================================
        if (currentTransactionType === "expense") {
          renderCategoryOptions(transaction.category || "");

          document.getElementById("transactionFund").value =
            transaction.fundType || "personal";
        } else {
          renderCategoryOptions(accountCategories[0]?.name || "");
          document.getElementById("transactionFund").value = "personal";
        }

        updateTypeUI();

        // =====================================
        // EDIT MODE
        // Không cho đổi Thu / Chi
        // =====================================
        const incomeBtn = document.getElementById("incomeTypeBtn");

        const expenseBtn = document.getElementById("expenseTypeBtn");

        if (currentTransactionType === "income") {
          incomeBtn.style.display = "block";
          expenseBtn.style.display = "none";
        } else {
          incomeBtn.style.display = "none";
          expenseBtn.style.display = "block";
        }

        document.getElementById("transactionModal").classList.add("show");
      };

      /* =====================================
         OPEN ADD MODAL
      ===================================== */

      window.openAddModal = function () {
        recurringPending = null;
        editingId = null;
        editingTransferId = null;

        currentTransactionType = "income";

        document.getElementById("modalTitle").textContent = "＋ Thêm giao dịch";
        document.getElementById("transactionFund").value = "personal";
        document.getElementById("transactionDate").value = getToday();

        document.getElementById("transactionAmount").value = "";

        document.getElementById("transactionNote").value = "";

        fillSourceSelect("transactionSource", "cash");

        document.getElementById("transactionIncomeKind").value = "normal";

        renderCategoryOptions("");

        // ADD MODE
        document.getElementById("incomeTypeBtn").style.display = "block";

        document.getElementById("expenseTypeBtn").style.display = "block";

        updateTypeUI();

        document.getElementById("transactionModal").classList.add("show");
      };

      /* =====================================
         CLOSE TRANSACTION MODAL
      ===================================== */

      window.closeModal = function () {
        recurringPending = null;
        document.getElementById("transactionModal").classList.remove("show");
        editingId = null;
      };

      /* =====================================
         TRANSACTION TYPE
      ===================================== */

      window.setTransactionType = function (type) {
        currentTransactionType = type;

        const categorySelect = document.getElementById("transactionCategory");

        const incomeKindSelect = document.getElementById(
          "transactionIncomeKind",
        );

        const sourceSelect = document.getElementById("transactionSource");

        // ==============================
        // CHUYỂN SANG CHI
        // ==============================
        if (type === "expense") {
          if (incomeKindSelect) {
            incomeKindSelect.value = "normal";
          }

          if (categorySelect) {
            categorySelect.value = accountCategories[0]?.name || "";
          }

          if (sourceSelect) {
            sourceSelect.disabled = false;
          }
        }

        // ==============================
        // CHUYỂN SANG THU
        // ==============================
        if (type === "income") {
          if (categorySelect) {
            categorySelect.value = "";
          }

          if (incomeKindSelect) {
            incomeKindSelect.value = "normal";
          }

          if (sourceSelect) {
            sourceSelect.disabled = false;
          }
        }

        updateTypeUI();
      };

      function updateTypeUI() {
        const incomeBtn = document.getElementById("incomeTypeBtn");

        const expenseBtn = document.getElementById("expenseTypeBtn");

        const categoryField = document.getElementById("categoryField");

        const sourceField = document.getElementById("sourceField");

        const incomeKindField = document.getElementById("incomeKindField");

        const sourceSelect = document.getElementById("transactionSource");

        const incomeKindSelect = document.getElementById(
          "transactionIncomeKind",
        );

        incomeBtn.classList.toggle(
          "active",
          currentTransactionType === "income",
        );

        expenseBtn.classList.toggle(
          "active",
          currentTransactionType === "expense",
        );

        sourceField.style.display = "flex";

        // =====================================
        // CHI
        // =====================================
        if (currentTransactionType === "expense") {
          categoryField.style.display = "flex";
          incomeKindField.style.display = "none";
          document.getElementById("expenseFundField").style.display = "flex";
          // Không để dữ liệu "Tiền trọ" dính sang Chi
          if (incomeKindSelect) {
            incomeKindSelect.value = "normal";
          }

          return;
        }

        // =====================================
        // THU
        // =====================================
        categoryField.style.display = "none";
        incomeKindField.style.display = "flex";
        document.getElementById("expenseFundField").style.display = "none";
        // Nếu là tiền trọ -> bắt buộc Bank
        // if (incomeKindSelect && incomeKindSelect.value === "rent") {
        //   sourceSelect.value = "bank";
        //   sourceSelect.disabled = true;
        // } else {
        //   sourceSelect.disabled = false;
        // }
        // Tiền trọ cũng được chọn nguồn tiền như khoản thu thông thường
        sourceSelect.disabled = false;
      }
      document
        .getElementById("transactionIncomeKind")
        ?.addEventListener("change", function () {
          const sourceSelect = document.getElementById("transactionSource");

          if (!sourceSelect) return;

          // if (this.value === "rent") {
          //   sourceSelect.value = "bank";
          //   sourceSelect.disabled = true;
          // } else {
          //   sourceSelect.disabled = false;
          // }

          // Không khóa nguồn tiền khi chọn khoản thu Tiền trọ
          sourceSelect.disabled = false;
        });
      /* =====================================
   ROOM RENT MODULE
===================================== */
      /* =====================================
   ROOM RENT - MONEY INPUT FORMATTING
===================================== */
      function setupRoomRentMoneyInputs() {
        const inputIds = [
          "roomDefaultRent",
          "roomDefaultGarbage",
          "roomElectricityRatePerRoom",
          "roomWaterRatePerRoom",
          "roomBillRent",
          "roomBillGarbage",
          "roomBillOtherAmount",
          "roomElectricityRatePreview",
          "roomWaterRatePreview",
        ];

        inputIds.forEach((id) => {
          const input = document.getElementById(id);
          if (!input || input.dataset.moneyFormatReady) return;

          input.type = "text";
          input.inputMode = "numeric";
          input.dataset.moneyFormatReady = "true";

          input.addEventListener("input", function () {
            const oldValue = this.value;
            const oldPosition = this.selectionStart ?? oldValue.length;

            const digitsBeforeCursor = oldValue
              .slice(0, oldPosition)
              .replace(/\D/g, "").length;

            const digits = oldValue.replace(/\D/g, "");

            const formatted = digits
              ? Number(digits).toLocaleString("vi-VN")
              : "";

            this.value = formatted;

            let newPosition = 0;
            let digitCount = 0;

            while (
              newPosition < formatted.length &&
              digitCount < digitsBeforeCursor
            ) {
              if (/\d/.test(formatted[newPosition])) {
                digitCount++;
              }
              newPosition++;
            }

            this.setSelectionRange(newPosition, newPosition);

            if (typeof window.calculateRoomBillPreview === "function") {
              window.calculateRoomBillPreview();
            }
          });
        });
      }

      setupRoomRentMoneyInputs();

      /* =====================================
   FIRESTORE REFERENCES
===================================== */

      function getRoomRentRoomsRef() {
        if (!db || !currentAccountId) {
          throw new Error("Chưa chọn tài khoản.");
        }

        return collection(db, "accounts", currentAccountId, "rooms");
      }

      function getRoomRentRoomRef(id) {
        if (!db || !currentAccountId) {
          throw new Error("Chưa chọn tài khoản.");
        }

        return doc(db, "accounts", currentAccountId, "rooms", id);
      }

      function getRoomRentBillsRef() {
        if (!db || !currentAccountId) {
          throw new Error("Chưa chọn tài khoản.");
        }

        return collection(db, "accounts", currentAccountId, "roomBills");
      }

      function getRoomRentBillRef(id) {
        if (!db || !currentAccountId) {
          throw new Error("Chưa chọn tài khoản.");
        }

        return doc(db, "accounts", currentAccountId, "roomBills", id);
      }

      function getRoomRentConfigRef() {
        if (!db || !currentAccountId) {
          throw new Error("Chưa chọn tài khoản.");
        }

        return doc(
          db,
          "accounts",
          currentAccountId,
          "settings",
          "roomRentConfig",
        );
      }

      /* =====================================
   HELPERS
===================================== */

      function roomRentMoney(value) {
        const amount = Number(value || 0);

        return amount.toLocaleString("vi-VN") + " ₫";
      }

      function roomRentNumber(value) {
        const number = Number(value);

        return Number.isFinite(number) ? number : 0;
      }

      function roomRentInputMoney(id) {
        const element = document.getElementById(id);

        return parseMoneyInput(element?.value || "0");
      }

      function roomRentEscapeHtml(value) {
        return String(value ?? "").replace(
          /[&<>"']/g,
          (character) =>
            ({
              "&": "&amp;",
              "<": "&lt;",
              ">": "&gt;",
              '"': "&quot;",
              "'": "&#39;",
            })[character],
        );
      }

      function roomRentCurrentMonth() {
        const now = new Date();

        return (
          now.getFullYear() + "-" + String(now.getMonth() + 1).padStart(2, "0")
        );
      }

      function roomRentSetInput(id, value) {
        const element = document.getElementById(id);

        if (!element) return;

        const moneyInputIds = [
          "roomDefaultRent",
          "roomDefaultGarbage",
          "roomElectricityRatePerRoom",
          "roomWaterRatePerRoom",
          "roomBillRent",
          "roomBillGarbage",
          "roomBillOtherAmount",
          "roomElectricityRatePreview",
          "roomWaterRatePreview",
        ];

        if (
          moneyInputIds.includes(id) &&
          value !== "" &&
          value !== null &&
          value !== undefined
        ) {
          element.value = Number(value).toLocaleString("vi-VN");
        } else {
          element.value = value ?? "";
        }
      }

      /* =====================================
   LOAD DATA
===================================== */

      async function loadRoomRentData() {
        if (!db || !currentAccountId || !isAppUnlocked) {
          return;
        }

        try {
          const loadingAccountId = currentAccountId;
          const [roomsSnapshot, billsSnapshot, configSnapshot] =
            await Promise.all([
              getDocs(getRoomRentRoomsRef()),
              getDocs(getRoomRentBillsRef()),
              getDoc(getRoomRentConfigRef()),
            ]);
          // Account đã thay đổi trong lúc chờ Firebase trả dữ liệu
          if (currentAccountId !== loadingAccountId) {
            return;
          }
          roomRentRooms = roomsSnapshot.docs.map((item) => ({
            id: item.id,
            ...item.data(),
          }));

          roomRentBills = billsSnapshot.docs.map((item) => ({
            id: item.id,
            ...item.data(),
          }));

          if (configSnapshot.exists()) {
            const data = configSnapshot.data();

            roomRentConfig = {
              electricityRate: roomRentNumber(data.electricityRate ?? 4000),
              waterRate: roomRentNumber(data.waterRate ?? 25000),
            };
          } else {
            roomRentConfig = {
              electricityRate: 4000,
              waterRate: 25000,
            };
          }

          // =====================================
          // MIGRATE OLD ROOM RATES
          // Chuyển đơn giá chung cũ vào từng phòng
          // =====================================

          for (const room of roomRentRooms) {
            const patch = {};

            if (room.electricityRate == null) {
              patch.electricityRate = roomRentConfig.electricityRate;
            }

            if (room.waterRate == null) {
              patch.waterRate = roomRentConfig.waterRate;
            }

            if (Object.keys(patch).length > 0) {
              await updateDoc(
                doc(db, "accounts", loadingAccountId, "rooms", room.id),
                {
                  ...patch,
                  updatedAt: serverTimestamp(),
                },
              );

              Object.assign(room, patch);
            }
          }
          roomRentLoadedAccountId = currentAccountId;
          // Cập nhật thống kê Thu tiền trọ trên Dashboard
          renderDashboard();
          renderRoomRentConfig();
          renderRoomRentRooms();
          renderRoomRentRoomOptions();
          renderRoomRentHistory();

          const monthInput = document.getElementById("roomBillMonth");

          if (monthInput && !monthInput.value) {
            monthInput.value = roomRentCurrentMonth();
          }

          const summaryMonthInput = document.getElementById(
            "roomRentSummaryMonth",
          );

          if (summaryMonthInput) {
            summaryMonthInput.value =
              monthInput?.value || roomRentCurrentMonth();
          }

          renderRoomRentSummary();

          await prepareRoomBillForSelection();
        } catch (error) {
          console.error("Load room rent data error:", error);

          await window.showAppDialog({
            title: "Không thể tải dữ liệu phòng",
            message:
              "Vui lòng kiểm tra Firestore Rules và thử lại.\n\n" +
              (error.message || ""),
            type: "error",
          });
        }
      }

      /* =====================================
   CONFIG
===================================== */

      function renderRoomRentConfig() {
        roomRentSetInput("roomElectricityRate", roomRentConfig.electricityRate);

        roomRentSetInput("roomWaterRate", roomRentConfig.waterRate);
      }

      window.saveRoomRentConfig = async function () {
        if (!isAppUnlocked || !currentAccountId) {
          return;
        }

        const electricityRate = roomRentInputMoney("roomElectricityRate");

        const waterRate = roomRentInputMoney("roomWaterRate");

        if (
          !Number.isSafeInteger(electricityRate) ||
          electricityRate < 0 ||
          !Number.isSafeInteger(waterRate) ||
          waterRate < 0
        ) {
          await window.showAppDialog({
            title: "Đơn giá không hợp lệ",
            message: "Vui lòng nhập đơn giá là số nguyên không âm.",
            type: "warning",
          });

          return;
        }

        try {
          roomRentConfig = {
            electricityRate,
            waterRate,
          };

          await setDoc(
            getRoomRentConfigRef(),
            {
              ...roomRentConfig,
              updatedAt: serverTimestamp(),
            },
            { merge: true },
          );

          await window.showAppDialog({
            title: "Đã lưu đơn giá",
            message: "Đơn giá điện và nước mặc định đã được cập nhật.",
            type: "success",
          });

          // Chỉ cập nhật đơn giá cho hóa đơn mới.
          // Hóa đơn cũ giữ nguyên snapshot.
          await prepareRoomBillForSelection();
        } catch (error) {
          console.error("Save room rent config error:", error);

          await window.showAppDialog({
            title: "Không thể lưu đơn giá",
            message: error.message || "",
            type: "error",
          });
        }
      };

      /* =====================================
   ROOM MANAGEMENT
===================================== */
      window.prepareNewRoomRentRoom = function () {
        // Xóa trạng thái chỉnh sửa và toàn bộ dữ liệu cũ
        editingRoomRentRoomId = null;

        roomRentSetInput("roomName", "");
        roomRentSetInput("roomDefaultRent", "");
        roomRentSetInput("roomDefaultGarbage", "");
        roomRentSetInput("roomElectricityRatePerRoom", "");
        roomRentSetInput("roomWaterRatePerRoom", "");

        // Cập nhật giao diện
        document.getElementById("saveRoomBtn").textContent = "＋ Thêm phòng";

        document.getElementById("cancelRoomEditBtn").style.display = "none";

        document.getElementById("roomRentRoomModalTitle").textContent =
          "＋ Thêm phòng";
        document.getElementById("roomType").value = "room";
        // Mở modal sau khi đã reset
        window.openRoomRentRoomModal();
      };
      window.openRoomRentRoomModal = function () {
        const modal = document.getElementById("roomRentRoomModal");
        if (!modal) return;

        modal.classList.add("show");

        setTimeout(() => {
          document.getElementById("roomName")?.focus();
        }, 100);
      };

      window.closeRoomRentRoomModal = function () {
        document.getElementById("roomRentRoomModal")?.classList.remove("show");
      };
      function renderRoomRentRooms() {
        const container = document.getElementById("roomRentRoomList");
        if (!container) return;

        const search = (
          document.getElementById("roomRentRoomSearch")?.value || ""
        )
          .trim()
          .toLocaleLowerCase("vi");

        const statusFilter =
          document.getElementById("roomRentRoomStatusFilter")?.value || "all";

        const sortedRooms = [...roomRentRooms].sort((a, b) =>
          String(a.name || "").localeCompare(String(b.name || ""), "vi", {
            numeric: true,
          }),
        );

        const filteredRooms = sortedRooms.filter((room) => {
          const inactive = room.isActive === false;

          const matchesSearch = String(room.name || "")
            .toLocaleLowerCase("vi")
            .includes(search);

          const matchesStatus =
            statusFilter === "all" ||
            (statusFilter === "active" && !inactive) ||
            (statusFilter === "inactive" && inactive);

          return matchesSearch && matchesStatus;
        });

        if (!roomRentRooms.length) {
          container.innerHTML = `
      <div class="rr-empty">
        Chưa có phòng nào. Hãy thêm phòng đầu tiên nhé.
      </div>
    `;
          return;
        }

        if (!filteredRooms.length) {
          container.innerHTML = `
      <div class="rr-empty">
        Không tìm thấy phòng phù hợp.
      </div>
    `;
          return;
        }

        container.innerHTML = filteredRooms
          .map((room) => {
            const inactive = room.isActive === false;

            const hasBills = roomRentBills.some(
              (bill) => bill.roomId === room.id,
            );

            return `
    <div class="rr-room-item">
      <div class="rr-room-heading">
      <div class="rr-room-name">
  ${roomRentEscapeHtml(room.name)}
</div>

<span class="type-badge ${room.type === "kiot" ? "expense" : "income"}">
  ${room.type === "kiot" ? "🏪 Kiot" : "🏠 Trọ"}
</span>

        <span class="rr-room-status ${inactive ? "inactive" : ""}">
          ${inactive ? "● Ngừng sử dụng" : "● Đang hoạt động"}
        </span>
      </div>

      <div class="rr-room-info">
        <span>Thuê: <strong>${roomRentMoney(room.defaultRent)}</strong></span>
        <span>Rác: <strong>${roomRentMoney(room.defaultGarbage)}</strong></span>
        <span>Điện: <strong>${roomRentMoney(room.electricityRate ?? roomRentConfig.electricityRate)}/kWh</strong></span>
        <span>Nước: <strong>${roomRentMoney(room.waterRate ?? roomRentConfig.waterRate)}/m³</strong></span>
      </div>

      <div class="rr-room-actions">
        <button
          class="rr-small-btn"
          onclick="editRoomRentRoom('${room.id}')"
        >✏️ Sửa</button>

        <button
          class="rr-small-btn"
          onclick="toggleRoomRentRoomStatus('${room.id}')"
        >${inactive ? "▶️ Kích hoạt" : "⏸ Ngừng"}</button>

        ${
          hasBills
            ? `<button
                 class="rr-small-btn danger"
                 onclick="clearRoomRentBills('${room.id}')"
               >🧹 Xóa hóa đơn</button>`
            : `<button
                 class="rr-small-btn danger"
                 onclick="deleteRoomRentRoom('${room.id}')"
               >🗑 Xóa phòng</button>`
        }
      </div>
    </div>
  `;
          })
          .join("");
      }
      window.renderRoomRentRooms = renderRoomRentRooms;
      function renderRoomRentRoomOptions() {
        const billSelect = document.getElementById("roomBillRoom");

        const historySelect = document.getElementById("roomHistoryFilter");

        const currentBillRoom = billSelect?.value || "";
        const currentHistoryRoom = historySelect?.value || "";

        const sortedRooms = [...roomRentRooms].sort((a, b) =>
          String(a.name || "").localeCompare(String(b.name || ""), "vi", {
            numeric: true,
          }),
        );

        const options = sortedRooms
          .map(
            (room) => `
    <option value="${room.id}">
      ${roomRentEscapeHtml(room.name)}
      ${room.isActive === false ? " (Ngừng sử dụng)" : ""}
    </option>
  `,
          )
          .join("");

        if (billSelect) {
          billSelect.innerHTML = `
      <option value="">-- Chọn phòng --</option>
      ${options}
    `;

          if (sortedRooms.some((room) => room.id === currentBillRoom)) {
            billSelect.value = currentBillRoom;
          }
        }

        if (historySelect) {
          historySelect.innerHTML = `
      <option value="">Tất cả phòng</option>
      ${options}
    `;

          historySelect.value = currentHistoryRoom;
        }
      }

      window.saveRoomRentRoom = async function () {
        if (!isAppUnlocked || !currentAccountId) {
          return;
        }

        const name = document.getElementById("roomName").value.trim();
        const roomType = document.getElementById("roomType")?.value || "room";
        const defaultRent = roomRentInputMoney("roomDefaultRent");
        const defaultGarbage = roomRentInputMoney("roomDefaultGarbage");

        const electricityRate = roomRentInputMoney(
          "roomElectricityRatePerRoom",
        );

        const waterRate = roomRentInputMoney("roomWaterRatePerRoom");

        if (!name) {
          await window.showAppDialog({
            title: "Thiếu tên phòng",
            message: "Vui lòng nhập tên phòng.",
            type: "warning",
          });
          return;
        }

        if (
          !Number.isSafeInteger(defaultRent) ||
          defaultRent < 0 ||
          !Number.isSafeInteger(defaultGarbage) ||
          defaultGarbage < 0 ||
          !Number.isSafeInteger(electricityRate) ||
          electricityRate < 0 ||
          !Number.isSafeInteger(waterRate) ||
          waterRate < 0
        ) {
          await window.showAppDialog({
            title: "Đơn giá không hợp lệ",
            message:
              "Vui lòng kiểm tra lại tiền thuê, tiền rác, giá điện và giá nước.",
            type: "warning",
          });
          return;
        }

        // Phòng và kiot không được trùng tên (không phân biệt hoa thường, khoảng trắng thừa)
        const nameKey = (value) =>
          String(value || "")
            .normalize("NFC")
            .trim()
            .replace(/\s+/g, " ")
            .toLowerCase();
        const duplicate = roomRentRooms.find(
          (room) =>
            room.id !== editingRoomRentRoomId &&
            nameKey(room.name) === nameKey(name),
        );
        if (duplicate) {
          await window.showAppDialog({
            title: "Trùng tên",
            message:
              "Đã có " +
              (duplicate.type === "kiot" ? "kiot" : "phòng") +
              ' tên "' +
              duplicate.name +
              '"' +
              (duplicate.isActive === false ? " (đã ngừng sử dụng)" : "") +
              ". Vui lòng đặt tên khác.",
            type: "warning",
          });
          return;
        }

        const data = {
          name,
          type: roomType,
          defaultRent,
          defaultGarbage,
          electricityRate,
          waterRate,
          updatedAt: serverTimestamp(),
        };
        // Không cho đổi loại nếu đã có hóa đơn
        if (editingRoomRentRoomId) {
          const existingRoom = roomRentRooms.find(
            (room) => room.id === editingRoomRentRoomId,
          );

          const hasBills = roomRentBills.some(
            (bill) => bill.roomId === editingRoomRentRoomId,
          );

          if (
            existingRoom &&
            hasBills &&
            (existingRoom.type || "room") !== roomType
          ) {
            await window.showAppDialog({
              title: "Không thể đổi loại",
              message:
                "loại này đã có hóa đơn. Bạn không thể đổi giữa Trọ và Kiot để tránh làm sai lệch thống kê lịch sử.",
              type: "warning",
            });

            return;
          }
        }

        try {
          if (editingRoomRentRoomId) {
            await updateDoc(getRoomRentRoomRef(editingRoomRentRoomId), data);
          } else {
            await addDoc(getRoomRentRoomsRef(), {
              ...data,
              isActive: true,
              createdAt: serverTimestamp(),
            });
          }

          resetRoomRentRoomForm();

          await loadRoomRentData();

          await window.showAppDialog({
            title: "Đã lưu phòng",
            message: "Thông tin phòng đã được lưu thành công.",
            type: "success",
          });
        } catch (error) {
          console.error("Save room error:", error);

          await window.showAppDialog({
            title: "Không thể lưu phòng",
            message: error.message || "",
            type: "error",
          });
        }
      };

      window.editRoomRentRoom = function (id) {
        const room = roomRentRooms.find((item) => item.id === id);

        if (!room) return;

        editingRoomRentRoomId = id;
        document.getElementById("roomType").value = room.type || "room";
        roomRentSetInput("roomName", room.name);

        roomRentSetInput("roomDefaultRent", room.defaultRent || 0);

        roomRentSetInput("roomDefaultGarbage", room.defaultGarbage || 0);

        roomRentSetInput(
          "roomElectricityRatePerRoom",
          room.electricityRate ?? roomRentConfig.electricityRate,
        );

        roomRentSetInput(
          "roomWaterRatePerRoom",
          room.waterRate ?? roomRentConfig.waterRate,
        );

        document.getElementById("saveRoomBtn").textContent =
          "💾 Cập nhật phòng";

        document.getElementById("cancelRoomEditBtn").style.display = "";
        document.getElementById("roomRentRoomModalTitle").textContent =
          "✏️ Chỉnh sửa phòng";

        window.openRoomRentRoomModal();
      };

      window.resetRoomRentRoomForm = function () {
        editingRoomRentRoomId = null;

        // Xóa toàn bộ input
        roomRentSetInput("roomName", "");
        roomRentSetInput("roomDefaultRent", "");
        roomRentSetInput("roomDefaultGarbage", "");
        roomRentSetInput("roomElectricityRatePerRoom", "");
        roomRentSetInput("roomWaterRatePerRoom", "");

        // Trả giao diện về trạng thái thêm phòng
        document.getElementById("saveRoomBtn").textContent = "＋ Thêm phòng";

        document.getElementById("cancelRoomEditBtn").style.display = "none";

        document.getElementById("roomRentRoomModalTitle").textContent =
          "＋ Thêm phòng";
        document.getElementById("roomType").value = "room";
        window.closeRoomRentRoomModal();
      };

      window.toggleRoomRentRoomStatus = async function (id) {
        const room = roomRentRooms.find((item) => item.id === id);

        if (!room) return;

        const nextStatus = room.isActive === false;

        const confirmed = await window.showAppDialog({
          title: nextStatus ? "Kích hoạt phòng?" : "Ngừng sử dụng phòng?",
          message: nextStatus
            ? `Bạn muốn kích hoạt lại ${room.name}?`
            : `Bạn muốn ngừng sử dụng ${room.name}?\n\nLịch sử hóa đơn vẫn được giữ lại.`,
          type: "warning",
          confirm: true,
          confirmText: nextStatus ? "Kích hoạt" : "Ngừng sử dụng",
        });

        if (!confirmed) return;

        try {
          await updateDoc(getRoomRentRoomRef(id), {
            isActive: nextStatus,
            updatedAt: serverTimestamp(),
          });

          await loadRoomRentData();
        } catch (error) {
          await window.showAppDialog({
            title: "Không thể cập nhật phòng",
            message: error.message || "",
            type: "error",
          });
        }
      };
      /* =====================================
   DELETE ALL BILLS OF A ROOM
===================================== */

      window.clearRoomRentBills = async function (roomId) {
        if (!isAppUnlocked || !currentAccountId) return;

        const accountId = currentAccountId;

        const room = roomRentRooms.find((item) => item.id === roomId);

        if (!room) return;

        try {
          // Giữ cố định đường dẫn account hiện tại
          const billsRef = getRoomRentBillsRef();

          // Lấy hóa đơn mới nhất
          const billsSnapshot = await getDocs(billsRef);

          if (currentAccountId !== accountId || !isAppUnlocked) {
            return;
          }

          const roomBills = billsSnapshot.docs.filter(
            (item) => item.data().roomId === roomId,
          );

          if (!roomBills.length) {
            await loadRoomRentData();
            return;
          }

          const confirmed = await window.showAppDialog({
            title: "Xóa toàn bộ hóa đơn?",
            message:
              `Phòng: ${room.name}\n\n` +
              `Số hóa đơn sẽ bị xóa: ${roomBills.length}\n\n` +
              "Toàn bộ lịch sử hóa đơn của riêng phòng này sẽ vào thùng rác, Admin có thể khôi phục.\n\n" +
              "Các phòng khác và hóa đơn của chúng không bị ảnh hưởng. " +
              "Thông tin phòng hiện tại vẫn được giữ lại.\n\n" +
              "Bạn có chắc chắn muốn tiếp tục không?",
            type: "danger",
            confirm: true,
            confirmText: "Xóa tất cả hóa đơn",
            cancelText: "Hủy",
          });

          if (!confirmed) return;

          if (currentAccountId !== accountId || !isAppUnlocked) {
            return;
          }

          // Kiểm tra lại dữ liệu ngay trước khi xóa
          const latestSnapshot = await getDocs(billsRef);

          if (currentAccountId !== accountId || !isAppUnlocked) {
            return;
          }

          const latestRoomBills = latestSnapshot.docs.filter(
            (item) => item.data().roomId === roomId,
          );

          if (!latestRoomBills.length) {
            await loadRoomRentData();
            return;
          }

          // Nếu đang sửa một hóa đơn thuộc phòng này,
          // đưa form về trạng thái thêm mới.
          const editingBillWillBeDeleted = latestRoomBills.some(
            (item) => item.id === editingRoomRentBillId,
          );

          // Xóa theo từng nhóm để tránh gửi quá nhiều request cùng lúc
          const chunkSize = 400;

          for (let i = 0; i < latestRoomBills.length; i += chunkSize) {
            if (currentAccountId !== accountId || !isAppUnlocked) {
              throw new Error(
                "Thao tác đã dừng vì tài khoản đã thay đổi hoặc ứng dụng bị khóa.",
              );
            }

            const chunk = latestRoomBills.slice(i, i + chunkSize);

            await moveRoomDocsToTrash(
              accountId,
              "roomBill",
              chunk.map((item) => ({ id: item.id, data: item.data() })),
            );
          }

          if (editingBillWillBeDeleted) {
            window.resetRoomRentBillForm();
          }

          await loadRoomRentData();

          await window.showAppDialog({
            title: "Đã xóa hóa đơn",
            message:
              `Đã xóa ${latestRoomBills.length} hóa đơn của phòng "${room.name}".\n\n` +
              "Thông tin phòng vẫn được giữ lại để bạn tiếp tục sử dụng.",
            type: "success",
          });
        } catch (error) {
          console.error("Clear room bills error:", error);

          await window.showAppDialog({
            title: "Không thể xóa hóa đơn",
            message: error.message || "Đã xảy ra lỗi khi xóa hóa đơn.",
            type: "error",
          });
        }
      };
      /* =====================================
   DELETE ROOM
===================================== */

      window.deleteRoomRentRoom = async function (id) {
        if (!isAppUnlocked || !currentAccountId) return;

        const accountId = currentAccountId;

        const room = roomRentRooms.find((item) => item.id === id);

        if (!room) return;

        try {
          // Lưu reference trước khi thực hiện các thao tác bất đồng bộ
          const roomRef = getRoomRentRoomRef(id);
          const billsRef = getRoomRentBillsRef();

          // Kiểm tra hóa đơn hiện có
          const billsSnapshot = await getDocs(billsRef);

          if (currentAccountId !== accountId || !isAppUnlocked) {
            return;
          }

          const hasBills = billsSnapshot.docs.some(
            (item) => item.data().roomId === id,
          );

          if (hasBills) {
            await loadRoomRentData();

            await window.showAppDialog({
              title: "Không thể xóa phòng",
              message:
                `Phòng "${room.name}" vẫn còn hóa đơn.\n\n` +
                "Bạn cần xóa toàn bộ hóa đơn của phòng trước khi xóa phòng.",
              type: "warning",
            });

            return;
          }

          const confirmed = await window.showAppDialog({
            title: "Xóa phòng?",
            message:
              `Bạn có chắc chắn muốn xóa phòng "${room.name}" không?\n\n` +
              "Phòng sẽ vào thùng rác, Admin có thể khôi phục.",
            type: "danger",
            confirm: true,
            confirmText: "Xóa phòng",
            cancelText: "Hủy",
          });

          if (!confirmed) return;

          if (currentAccountId !== accountId || !isAppUnlocked) {
            return;
          }

          // Kiểm tra lần cuối để tránh xóa phòng vừa phát sinh hóa đơn
          const latestSnapshot = await getDocs(billsRef);

          if (currentAccountId !== accountId || !isAppUnlocked) {
            return;
          }

          const hasNewBills = latestSnapshot.docs.some(
            (item) => item.data().roomId === id,
          );

          if (hasNewBills) {
            await loadRoomRentData();

            await window.showAppDialog({
              title: "Không thể xóa phòng",
              message:
                "Phòng vừa phát sinh hóa đơn. Hãy kiểm tra và xử lý hóa đơn trước khi xóa phòng.",
              type: "warning",
            });

            return;
          }

          const roomSnapshot = await getDoc(roomRef);
          if (roomSnapshot.exists()) {
            await moveRoomDocsToTrash(accountId, "room", [
              { id, data: roomSnapshot.data() },
            ]);
          }

          if (editingRoomRentRoomId === id) {
            resetRoomRentRoomForm();
          }

          await loadRoomRentData();

          await window.showAppDialog({
            title: "Đã xóa phòng",
            message: `Phòng "${room.name}" đã được xóa thành công.`,
            type: "success",
          });
        } catch (error) {
          console.error("Delete room error:", error);

          await window.showAppDialog({
            title: "Không thể xóa phòng",
            message: error.message || "Đã xảy ra lỗi khi xóa phòng.",
            type: "error",
          });
        }
      };
      /* =====================================
   BILL CALCULATION
===================================== */

      function calculateRoomRentValues() {
        const electricityOld = Number(
          document.getElementById("roomElectricityOld").value,
        );

        const electricityNew = Number(
          document.getElementById("roomElectricityNew").value,
        );

        const waterOld = Number(document.getElementById("roomWaterOld").value);

        const waterNew = Number(document.getElementById("roomWaterNew").value);

        const electricityRate = roomRentInputMoney(
          "roomElectricityRatePreview",
        );

        const waterRate = roomRentInputMoney("roomWaterRatePreview");

        const rent = roomRentInputMoney("roomBillRent");
        const garbage = roomRentInputMoney("roomBillGarbage");
        const otherAmount = roomRentInputMoney("roomBillOtherAmount");

        const electricityUsage =
          electricityNew >= electricityOld
            ? electricityNew - electricityOld
            : -1;

        const waterUsage = waterNew >= waterOld ? waterNew - waterOld : -1;

        const electricityAmount =
          electricityUsage >= 0 ? electricityUsage * electricityRate : 0;

        const waterAmount = waterUsage >= 0 ? waterUsage * waterRate : 0;

        const total =
          electricityAmount + waterAmount + rent + garbage + otherAmount;

        return {
          electricityOld,
          electricityNew,
          electricityUsage,
          electricityRate,
          electricityAmount,

          waterOld,
          waterNew,
          waterUsage,
          waterRate,
          waterAmount,

          rent,
          garbage,

          otherName: document.getElementById("roomBillOtherName").value.trim(),

          otherAmount,
          total,
        };
      }

      window.calculateRoomBillPreview = function () {
        const values = calculateRoomRentValues();

        document.getElementById("roomElectricityUsage").textContent =
          values.electricityUsage >= 0
            ? values.electricityUsage.toLocaleString("vi-VN") + " kWh"
            : "Chỉ số không hợp lệ";

        document.getElementById("roomElectricityAmount").textContent =
          roomRentMoney(values.electricityAmount);

        document.getElementById("roomWaterUsage").textContent =
          values.waterUsage >= 0
            ? values.waterUsage.toLocaleString("vi-VN") + " m³"
            : "Chỉ số không hợp lệ";

        document.getElementById("roomWaterAmount").textContent = roomRentMoney(
          values.waterAmount,
        );

        document.getElementById("roomBillTotal").textContent = roomRentMoney(
          values.total,
        );
      };
      // =====================================
      // COPY CHI TIẾT TIỀN PHÒNG GỬI KHÁCH
      // =====================================

      // Hiển thị thành tiền: làm tròn lên đến nghìn gần nhất
      function formatRoomBillShortAmount(value) {
        const amount = Math.ceil(Number(value || 0) / 1000);

        return amount.toLocaleString("vi-VN");
      }

      // Hiển thị đơn giá: giữ nguyên số lẻ
      function formatRoomBillRate(value) {
        return (Number(value || 0) / 1000).toLocaleString("vi-VN", {
          maximumFractionDigits: 3,
        });
      }
      function formatRoomBillMillion(amount) {
        const value = Math.round(Number(amount) || 0);

        if (value >= 1000000) {
          const millions = Math.floor(value / 1000000);
          const thousands = Math.floor((value % 1000000) / 1000);

          return thousands > 0
            ? `${millions}tr${String(thousands).padStart(3, "0")}`
            : `${millions}tr`;
        }

        if (value >= 1000) {
          return `${Math.floor(value / 1000)}k`;
        }

        return String(value);
      }
      window.copyRoomRentBillText = async function () {
        const roomId = document.getElementById("roomBillRoom")?.value;
        const month = document.getElementById("roomBillMonth")?.value;

        const room = roomRentRooms.find((item) => item.id === roomId);

        if (!room || !month) {
          await window.showAppDialog({
            title: "Thiếu thông tin",
            message: "Vui lòng chọn phòng và tháng cần tính.",
            type: "warning",
          });
          return;
        }

        const values = calculateRoomRentValues();

        // Kiểm tra chỉ số công tơ
        if (
          !Number.isSafeInteger(values.electricityOld) ||
          !Number.isSafeInteger(values.electricityNew) ||
          !Number.isSafeInteger(values.waterOld) ||
          !Number.isSafeInteger(values.waterNew) ||
          values.electricityNew < values.electricityOld ||
          values.waterNew < values.waterOld
        ) {
          await window.showAppDialog({
            title: "Chỉ số chưa hợp lệ",
            message: "Vui lòng kiểm tra lại chỉ số điện và nước.",
            type: "warning",
          });
          return;
        }
        const roundedTotal =
          Math.ceil(values.electricityAmount / 1000) * 1000 +
          Math.ceil(values.waterAmount / 1000) * 1000 +
          values.rent +
          values.garbage +
          values.otherAmount;
        const lines = [
          `Tiền ${room.name} - tháng ${month.split("-").reverse().join(".")}`,
          "",
          `Điện: ${values.electricityNew} - ${values.electricityOld} = ${values.electricityUsage} x ${formatRoomBillRate(values.electricityRate)} = ${formatRoomBillMillion(values.electricityAmount)}`,

          `Nước: ${values.waterNew} - ${values.waterOld} = ${values.waterUsage} x ${formatRoomBillRate(values.waterRate)} = ${formatRoomBillMillion(values.waterAmount)}`,

          `Rác: ${formatRoomBillMillion(values.garbage)}`,
          `Nhà: ${formatRoomBillMillion(values.rent)}`,
        ];

        // Chỉ thêm phụ thu khi có số tiền
        if (values.otherAmount > 0) {
          lines.push(
            `${values.otherName || "Phụ thu"}: ${formatRoomBillShortAmount(values.otherAmount)}`,
          );
        }

        lines.push("", `Tổng: ${formatRoomBillMillion(roundedTotal)}`);
        const text = lines.join("\n");

        try {
          await navigator.clipboard.writeText(text);

          await window.showAppDialog({
            title: "Đã copy chi tiết tiền phòng",
            message: "Bạn có thể dán nội dung và gửi cho khách.",
            type: "success",
          });
        } catch (error) {
          // Fallback nếu trình duyệt không hỗ trợ Clipboard API
          const textarea = document.createElement("textarea");
          textarea.value = text;
          textarea.style.position = "fixed";
          textarea.style.opacity = "0";

          document.body.appendChild(textarea);
          textarea.select();

          const copied = document.execCommand("copy");
          textarea.remove();

          if (copied) {
            await window.showAppDialog({
              title: "Đã copy chi tiết tiền phòng",
              message: "Bạn có thể dán nội dung và gửi cho khách.",
              type: "success",
            });
          } else {
            await window.showAppDialog({
              title: "Không thể copy",
              message: "Vui lòng thử lại trên trình duyệt.",
              type: "error",
            });
          }
        }
      };
      /* =====================================
   BILL FORM
===================================== */

      function fillRoomRentBillForm(bill) {
        roomRentSetInput("roomElectricityOld", bill.electricityOld);

        roomRentSetInput("roomElectricityNew", bill.electricityNew);

        roomRentSetInput("roomElectricityRatePreview", bill.electricityRate);

        roomRentSetInput("roomWaterOld", bill.waterOld);

        roomRentSetInput("roomWaterNew", bill.waterNew);

        roomRentSetInput("roomWaterRatePreview", bill.waterRate);

        roomRentSetInput("roomBillRent", bill.rent);
        roomRentSetInput("roomBillGarbage", bill.garbage);

        roomRentSetInput("roomBillOtherName", bill.otherName || "");

        roomRentSetInput("roomBillOtherAmount", bill.otherAmount || 0);

        window.calculateRoomBillPreview();
      }

      async function prepareRoomBillForSelection() {
        const roomId = document.getElementById("roomBillRoom")?.value;

        const month = document.getElementById("roomBillMonth")?.value;
        const summaryMonthInput = document.getElementById(
          "roomRentSummaryMonth",
        );

        if (summaryMonthInput && month) {
          summaryMonthInput.value = month;
        }

        renderRoomRentSummary();
        if (!roomId || !month) {
          clearRoomRentBillFormUI(false);
          return;
        }

        const room = roomRentRooms.find((item) => item.id === roomId);

        if (!room) return;

        const existingBill = roomRentBills.find(
          (item) => item.roomId === roomId && item.month === month,
        );

        if (existingBill) {
          editingRoomRentBillId = existingBill.id;

          fillRoomRentBillForm(existingBill);

          document.getElementById("saveRoomBillBtn").textContent =
            "💾 Cập nhật hóa đơn";

          document.getElementById("roomRentBillMessage").textContent =
            "Đang chỉnh sửa hóa đơn đã lưu.";

          return;
        }

        editingRoomRentBillId = null;

        document.getElementById("saveRoomBillBtn").textContent =
          "💾 Lưu hóa đơn";

        document.getElementById("roomRentBillMessage").textContent = "";

        // Tìm hóa đơn gần nhất trước tháng hiện tại.
        const previousBill = roomRentBills
          .filter(
            (item) =>
              item.roomId === roomId && String(item.month || "") < month,
          )
          .sort((a, b) =>
            String(b.month || "").localeCompare(String(a.month || "")),
          )[0];

        fillRoomRentBillForm({
          electricityOld: previousBill?.electricityNew ?? "",

          electricityNew: "",

          electricityRate:
            room.electricityRate ?? roomRentConfig.electricityRate,

          waterOld: previousBill?.waterNew ?? "",

          waterNew: "",

          waterRate: room.waterRate ?? roomRentConfig.waterRate,
          rent: room.defaultRent || 0,

          garbage: room.defaultGarbage || 0,

          otherName: "",
          otherAmount: 0,
        });
      }
      window.prepareRoomBillForSelection = prepareRoomBillForSelection;

      window.resetRoomRentBillForm = function () {
        editingRoomRentBillId = null;

        const monthInput = document.getElementById("roomBillMonth");

        if (monthInput) {
          monthInput.value = roomRentCurrentMonth();
        }

        const message = document.getElementById("roomRentBillMessage");

        if (message) message.textContent = "";

        void prepareRoomBillForSelection();
      };

      /* =====================================
   SAVE BILL
===================================== */

      window.saveRoomRentBill = async function () {
        if (!isAppUnlocked || !currentAccountId) {
          return;
        }

        const roomId = document.getElementById("roomBillRoom").value;

        const month = document.getElementById("roomBillMonth").value;

        const room = roomRentRooms.find((item) => item.id === roomId);

        if (!room || !month) {
          await window.showAppDialog({
            title: "Thiếu thông tin",
            message: "Vui lòng chọn phòng và tháng cần tính.",
            type: "warning",
          });

          return;
        }

        const values = calculateRoomRentValues();

        if (
          !Number.isSafeInteger(values.electricityOld) ||
          !Number.isSafeInteger(values.electricityNew) ||
          !Number.isSafeInteger(values.waterOld) ||
          !Number.isSafeInteger(values.waterNew) ||
          values.electricityOld < 0 ||
          values.electricityNew < values.electricityOld ||
          values.waterOld < 0 ||
          values.waterNew < values.waterOld
        ) {
          await window.showAppDialog({
            title: "Chỉ số công tơ không hợp lệ",
            message:
              "Vui lòng kiểm tra lại chỉ số cũ và chỉ số mới.\n\n" +
              "Chỉ số mới không được nhỏ hơn chỉ số cũ.",
            type: "warning",
          });

          return;
        }

        if (
          !Number.isSafeInteger(values.electricityRate) ||
          values.electricityRate < 0 ||
          !Number.isSafeInteger(values.waterRate) ||
          values.waterRate < 0 ||
          !Number.isSafeInteger(values.rent) ||
          values.rent < 0 ||
          !Number.isSafeInteger(values.garbage) ||
          values.garbage < 0 ||
          !Number.isSafeInteger(values.otherAmount) ||
          values.otherAmount < 0 ||
          !Number.isSafeInteger(values.total)
        ) {
          await window.showAppDialog({
            title: "Số tiền không hợp lệ",
            message: "Vui lòng kiểm tra lại các khoản tiền.",
            type: "warning",
          });

          return;
        }

        // ID cố định theo phòng + tháng:
        // Mỗi phòng chỉ có một hóa đơn trong một tháng.
        const billId = `${month}_${roomId}`;

        const data = {
          roomId,
          roomName: room.name,
          type: room.type || "room",
          month,

          electricityOld: values.electricityOld,
          electricityNew: values.electricityNew,
          electricityUsage: values.electricityUsage,
          electricityRate: values.electricityRate,
          electricityAmount: values.electricityAmount,

          waterOld: values.waterOld,
          waterNew: values.waterNew,
          waterUsage: values.waterUsage,
          waterRate: values.waterRate,
          waterAmount: values.waterAmount,

          rent: values.rent,
          garbage: values.garbage,

          otherName: values.otherName,
          otherAmount: values.otherAmount,

          total: values.total,

          updatedAt: serverTimestamp(),
        };

        try {
          const billRef = getRoomRentBillRef(billId);

          const existingSnapshot = await getDoc(billRef);

          const existingData = existingSnapshot.exists()
            ? existingSnapshot.data()
            : {};

          await setDoc(billRef, {
            ...data,

            // Giữ lại số tiền đã nhận trước đó.
            paidAmount: Number(existingData.paidAmount || 0),
            paidCash: Number(existingData.paidCash || 0),
            paidBank: Number(existingData.paidBank || 0),
            paidByBank: existingData.paidByBank || {},
            paidAt: existingData.paidAt || "",

            createdAt: existingSnapshot.exists()
              ? existingData.createdAt || serverTimestamp()
              : serverTimestamp(),
          });

          editingRoomRentBillId = billId;

          await loadRoomRentData();

          document.getElementById("roomRentBillMessage").textContent =
            "Đã lưu hóa đơn thành công.";

          await window.showAppDialog({
            title: "Đã lưu hóa đơn",
            message:
              `Hóa đơn ${room.name} - ${month} đã được lưu.\n\n` +
              `Tổng tiền: ${roomRentMoney(values.total)}`,
            type: "success",
          });
        } catch (error) {
          console.error("Save room rent bill error:", error);

          await window.showAppDialog({
            title: "Không thể lưu hóa đơn",
            message:
              "Vui lòng kiểm tra Firebase và thử lại.\n\n" +
              (error.message || ""),
            type: "error",
          });
        }
      };

      window.openRoomPaymentDetail = function (roomId, month) {
        const room = roomRentRooms.find((r) => r.id === roomId);
        const bill = roomRentBills.find(
          (b) => b.roomId === roomId && b.month === month,
        );

        if (!room || !bill) return;

        const legacyPaid =
          Array.isArray(room.paidMonths) && room.paidMonths.includes(month);

        const total = Number(bill.total || 0);

        const paidAmount = Number(bill.paidAmount ?? (legacyPaid ? total : 0));

        const paidCash = Number(bill.paidCash || 0);
        const paidBank = Number(bill.paidBank || 0);

        // Các khoản thanh toán cũ chưa có thông tin nguồn tiền
        const unclassified = Math.max(0, paidAmount - paidCash - paidBank);

        const remaining = Math.max(0, total - paidAmount);

        const progress =
          total > 0 ? Math.min(100, (paidAmount / total) * 100) : 0;

        currentRoomPaymentDetail = { roomId, month };

        document.getElementById("roomPaymentDetailContent").innerHTML = `
    <div style="padding:16px 0">

      <div style="color:var(--muted);font-size:13px;margin-bottom:18px">
        ${roomRentEscapeHtml(room.name)} · Tháng ${month}
      </div>

      <div style="margin-bottom:18px">
        <div style="font-size:12px;color:var(--muted)">
          ĐÃ NHẬN
        </div>
        <div style="font-size:25px;font-weight:800;color:var(--income)">
          ${roomRentMoney(paidAmount)}
        </div>
      </div>
      <div style="
  display:grid;
  gap:10px;
  margin-bottom:18px;
  padding:12px;
  background:var(--bg);
  border:1px solid var(--border);
  border-radius:10px;
">
  <div style="display:flex;justify-content:space-between;gap:10px">
    <span style="color:var(--muted)">💵 Tiền mặt</span>
    <strong>${roomRentMoney(paidCash)}</strong>
  </div>

  <div style="display:flex;justify-content:space-between;gap:10px">
    <span style="color:var(--muted)">🏦 Ngân hàng</span>
    <strong>${roomRentMoney(paidBank)}</strong>
  </div>
  ${Object.entries(bill.paidByBank || {})
    .filter(([, amount]) => amount > 0)
    .map(
      ([id, amount]) =>
        `<div style="display:flex;justify-content:space-between;gap:10px;font-size:12px;padding-left:22px"><span style="color:var(--muted)">${escapeHtml(bankName(id) || "Ngân hàng")}</span><span>${roomRentMoney(amount)}</span></div>`,
    )
    .join("")}

  ${
    unclassified > 0
      ? `
        <div style="display:flex;justify-content:space-between;gap:10px">
          <span style="color:var(--muted)">Chưa phân loại (dữ liệu cũ)</span>
          <strong>${roomRentMoney(unclassified)}</strong>
        </div>
      `
      : ""
  }
</div>

      <div style="margin-bottom:18px">
        <div style="font-size:12px;color:var(--muted)">
          CÒN THIẾU
        </div>
        <div style="font-size:25px;font-weight:800;color:var(--warning, #f59e0b)">
          ${roomRentMoney(remaining)}
        </div>
      </div>

      <div style="margin-bottom:18px">
        <div style="display:flex;justify-content:space-between;
                    font-size:12px;margin-bottom:7px">
          <span>Tiến độ thanh toán</span>
          <strong>${progress.toFixed(0)}%</strong>
        </div>

        <div class="rr-payment-progress">
          <div class="rr-payment-progress-fill"
               style="width:${progress}%"></div>
        </div>
      </div>

      <div style="border-top:1px solid var(--border);
                  padding-top:14px;display:flex;
                  justify-content:space-between">
        <span style="color:var(--muted)">Tổng hóa đơn</span>
        <strong>${roomRentMoney(total)}</strong>
      </div>

    </div>
  `;

        document.getElementById("roomPaymentDetailEditBtn").onclick = () => {
          closeRoomPaymentDetail();
          recordRoomRentPayment(roomId, month, "edit");
        };

        document
          .getElementById("roomPaymentDetailBackdrop")
          .classList.add("show");
      };

      window.closeRoomPaymentDetail = function () {
        document
          .getElementById("roomPaymentDetailBackdrop")
          .classList.remove("show");

        currentRoomPaymentDetail = null;
      };
      /* =====================================
   MONTHLY UTILITY SUMMARY
===================================== */

      // ----- Bấm tiêu đề cột để sắp xếp bảng Nhà trọ / Kiot -----
      var roomSummarySort = {}; // var: bảng có thể vẽ trước dòng này khi khôi phục trang { room: { col, dir }, kiot: { col, dir } }

      function sortRoomSummaryRows(rows, type) {
        const table = document
          .getElementById(`roomRentSummaryBody_${type}`)
          .closest("table");
        const sort = (roomSummarySort ||= {})[type];

        [...table.tHead.rows[0].cells].forEach((th, col) => {
          if (!th.dataset.sortable) {
            th.dataset.sortable = "1";
            th.tabIndex = 0;
            th.title = "Bấm để sắp xếp";
            th.style.cursor = "pointer";
            th.style.whiteSpace = "nowrap";
            th.append(document.createElement("span"));
            const toggle = () => {
              const current = roomSummarySort[type];
              // Tăng dần → giảm dần → thứ tự mặc định theo tên
              if (current?.col !== col) roomSummarySort[type] = { col, dir: 1 };
              else if (current.dir === 1)
                roomSummarySort[type] = { col, dir: -1 };
              else delete roomSummarySort[type];
              renderRoomRentSummary();
            };
            th.addEventListener("click", toggle);
            th.addEventListener("keydown", (event) => {
              if (event.key !== "Enter" && event.key !== " ") return;
              event.preventDefault();
              toggle();
            });
          }
          th.lastElementChild.textContent =
            sort?.col === col ? (sort.dir > 0 ? " ▲" : " ▼") : " ↕";
        });

        if (!sort) return;
        // Đúng thứ tự cột trên bảng
        const value = [
          (row) => String(row.room.name || ""),
          (row) => Number(row.bill?.electricityUsage || 0),
          (row) => Number(row.bill?.electricityAmount || 0),
          (row) => Number(row.bill?.waterUsage || 0),
          (row) => Number(row.bill?.waterAmount || 0),
          (row) => row.total,
          // Thanh toán: tỷ lệ đã thu
          (row) => (row.total ? row.paidAmount / row.total : 0),
        ][sort.col];
        rows.sort((a, b) => {
          // Phòng chưa có hóa đơn luôn nằm cuối khi xếp theo số liệu
          if (sort.col && Boolean(a.bill) !== Boolean(b.bill))
            return a.bill ? -1 : 1;
          const x = value(a);
          const y = value(b);
          return (
            sort.dir *
            (typeof x === "number"
              ? x - y
              : x.localeCompare(y, "vi", { numeric: true }))
          );
        });
      }

      // Liệt kê các tháng còn hóa đơn chưa thu đủ, bấm vào để xem tháng đó
      function renderRoomRentUnpaidMonths(selectedMonth) {
        const box = document.getElementById("roomRentUnpaidMonths");
        if (!box) return;

        // Chỉ tính phòng đang sử dụng, giống bảng thống kê bên dưới
        const activeRooms = new Map(
          roomRentRooms
            .filter((room) => room.isActive !== false)
            .map((room) => [room.id, room]),
        );
        const months = new Map();

        roomRentBills.forEach((bill) => {
          const room = activeRooms.get(bill.roomId);
          if (!room || !bill.month) return;

          const total = Number(bill.total || 0);
          const legacyPaid =
            Array.isArray(room.paidMonths) &&
            room.paidMonths.includes(bill.month);
          const paid = Number(bill.paidAmount ?? (legacyPaid ? total : 0));
          if (total - paid <= 0) return;

          const entry = months.get(bill.month) || { count: 0, remaining: 0 };
          entry.count += 1;
          entry.remaining += total - paid;
          months.set(bill.month, entry);
        });

        if (!months.size) {
          box.innerHTML = "";
          return;
        }

        box.innerHTML = `
          <div class="rr-unpaid">
            <div class="rr-unpaid-title">⚠️ Tháng chưa thu đủ (${months.size})</div>
            <div class="rr-unpaid-list">
              ${[...months]
                .sort(([a], [b]) => a.localeCompare(b))
                .map(([month, { count, remaining }]) => {
                  const [year, number] = month.split("-");
                  return `
                    <button type="button" class="rr-unpaid-month${month === selectedMonth ? " active" : ""}" data-unpaid-month="${roomRentEscapeHtml(month)}">
                      <strong>Tháng ${Number(number)}/${roomRentEscapeHtml(year)}</strong>
                      <span>${count} phòng/kiot · còn ${roomRentMoney(remaining)}</span>
                    </button>`;
                })
                .join("")}
            </div>
          </div>`;

        box.querySelectorAll("[data-unpaid-month]").forEach((button) => {
          button.addEventListener("click", () => {
            document.getElementById("roomRentSummaryMonth").value =
              button.dataset.unpaidMonth;
            window.changeRoomRentSummaryMonth();
          });
        });
      }

      function renderRoomRentSummary() {
        const month =
          document.getElementById("roomRentSummaryMonth")?.value ||
          roomRentCurrentMonth();

        renderRoomRentUnpaidMonths(month);

        const typeConfigs = [
          {
            type: "room",
            label: "phòng",
            suffix: "room",
          },
          {
            type: "kiot",
            label: "kiot",
            suffix: "kiot",
          },
        ];

        // Danh sách phòng để xác định loại cho các hóa đơn cũ
        // chưa có trường type.
        const roomById = new Map(roomRentRooms.map((room) => [room.id, room]));

        // Chỉ lấy hóa đơn của tháng đang xem.
        const monthlyBills = roomRentBills.filter(
          (bill) => bill.month === month,
        );

        typeConfigs.forEach(({ type, label, suffix }) => {
          const tbody = document.getElementById(
            `roomRentSummaryBody_${suffix}`,
          );

          if (!tbody) return;

          // Lọc loại đang hoạt động theo loại.
          // Dữ liệu cũ không có type sẽ mặc định là room.
          const activeRooms = roomRentRooms
            .filter(
              (room) =>
                room.isActive !== false && (room.type || "room") === type,
            )
            .sort((a, b) =>
              String(a.name || "").localeCompare(String(b.name || ""), "vi", {
                numeric: true,
              }),
            );

          // Chỉ lấy hóa đơn thuộc đúng loại.
          const billsOfType = monthlyBills.filter((bill) => {
            const room = roomById.get(bill.roomId);

            const billType = bill.type || room?.type || "room";

            return billType === type;
          });

          const billByRoom = new Map(
            billsOfType.map((bill) => [bill.roomId, bill]),
          );

          // Ghép phòng và hóa đơn.
          const rows = activeRooms.map((room) => {
            const bill = billByRoom.get(room.id) || null;

            const legacyPaid =
              Array.isArray(room.paidMonths) && room.paidMonths.includes(month);

            const total = Number(bill?.total || 0);

            const paidAmount = bill
              ? Number(bill.paidAmount ?? (legacyPaid ? total : 0))
              : 0;

            const remainingAmount = Math.max(0, total - paidAmount);

            const isPaid = !!bill && total > 0 && paidAmount >= total;

            return {
              room,
              bill,
              total,
              paidAmount,
              remainingAmount,
              isPaid,
            };
          });

          const savedRows = rows.filter((item) => item.bill);

          const paidCount = rows.filter((item) => item.isPaid).length;

          // Tổng điện.
          const totalElectricityUsage = savedRows.reduce(
            (sum, item) => sum + Number(item.bill.electricityUsage || 0),
            0,
          );

          const totalElectricityAmount = savedRows.reduce(
            (sum, item) => sum + Number(item.bill.electricityAmount || 0),
            0,
          );

          // Tổng nước.
          const totalWaterUsage = savedRows.reduce(
            (sum, item) => sum + Number(item.bill.waterUsage || 0),
            0,
          );

          const totalWaterAmount = savedRows.reduce(
            (sum, item) => sum + Number(item.bill.waterAmount || 0),
            0,
          );

          // Tổng hóa đơn.
          const totalRoomBillAmount = savedRows.reduce(
            (sum, item) => sum + item.total,
            0,
          );

          const totalPaidAmount = savedRows.reduce(
            (sum, item) => sum + item.paidAmount,
            0,
          );

          const totalRemainingAmount = savedRows.reduce(
            (sum, item) => sum + item.remainingAmount,
            0,
          );

          // Cập nhật thống kê tiền.
          const totalKpi = document.getElementById(
            `roomSummaryTotalAmount_${suffix}`,
          );

          const paidKpi = document.getElementById(
            `roomSummaryPaidAmount_${suffix}`,
          );

          const remainingKpi = document.getElementById(
            `roomSummaryRemainingAmount_${suffix}`,
          );

          if (totalKpi) {
            totalKpi.textContent = roomRentMoney(totalRoomBillAmount);
          }

          if (paidKpi) {
            paidKpi.textContent = roomRentMoney(totalPaidAmount);
          }

          if (remainingKpi) {
            remainingKpi.textContent = roomRentMoney(totalRemainingAmount);
          }

          // Cập nhật thống kê điện nước.
          const electricityUsage = document.getElementById(
            `roomSummaryElectricityUsage_${suffix}`,
          );

          const electricityAmount = document.getElementById(
            `roomSummaryElectricityAmount_${suffix}`,
          );

          const waterUsage = document.getElementById(
            `roomSummaryWaterUsage_${suffix}`,
          );

          const waterAmount = document.getElementById(
            `roomSummaryWaterAmount_${suffix}`,
          );

          if (electricityUsage) {
            electricityUsage.textContent =
              totalElectricityUsage.toLocaleString("vi-VN") + " kWh";
          }

          if (electricityAmount) {
            electricityAmount.textContent = roomRentMoney(
              totalElectricityAmount,
            );
          }

          if (waterUsage) {
            waterUsage.textContent =
              totalWaterUsage.toLocaleString("vi-VN") + " m³";
          }

          if (waterAmount) {
            waterAmount.textContent = roomRentMoney(totalWaterAmount);
          }

          // Số lượng hóa đơn và thanh toán.
          const countElement = document.getElementById(
            `roomSummaryBillCount_${suffix}`,
          );

          if (countElement) {
            countElement.textContent =
              `Đã có hóa đơn: ${savedRows.length} / ${activeRooms.length} ${label} đang hoạt động · ` +
              `Đã thanh toán đủ: ${paidCount} / ${activeRooms.length}`;
          }

          sortRoomSummaryRows(rows, type);

          // Render bảng chi tiết.
          if (!rows.length) {
            tbody.innerHTML = `
        <tr>
          <td colspan="7" class="rr-empty">
            Chưa có ${type === "kiot" ? "kiot" : "phòng"} đang hoạt động.
          </td>
        </tr>
      `;
          } else {
            tbody.innerHTML = rows
              .map(
                ({ room, bill, total, paidAmount, isPaid }) => `
            <tr>
              <td style="padding:10px 8px">
                <strong>
                  ${roomRentEscapeHtml(room.name)}
                </strong>

                ${bill ? "" : '<div style="color:var(--muted);font-size:11px">Chưa có hóa đơn</div>'}
              </td>

              <td style="text-align:right;padding:10px 8px">
                ${bill ? Number(bill.electricityUsage || 0).toLocaleString("vi-VN") + " kWh" : "—"}
              </td>

              <td style="text-align:right;padding:10px 8px">
                ${bill ? roomRentMoney(bill.electricityAmount) : "—"}
              </td>

              <td style="text-align:right;padding:10px 8px">
                ${bill ? Number(bill.waterUsage || 0).toLocaleString("vi-VN") + " m³" : "—"}
              </td>

              <td style="text-align:right;padding:10px 8px">
                ${bill ? roomRentMoney(bill.waterAmount) : "—"}
              </td>

              <td style="text-align:right;padding:10px 8px">
                ${bill ? `<strong style="color:var(--primary)">${roomRentMoney(total)}</strong>` : "—"}
              </td>

              <td class="rr-payment-cell">
                ${
                  !bill
                    ? `
                      <span style="color:var(--muted)">
                        Chưa có hóa đơn
                      </span>
                    `
                    : isPaid
                      ? `
                        <div class="rr-payment-complete">
                          ✓ Đã thanh toán đủ
                        </div>

                        <div style="font-size:12px;color:var(--muted);margin-top:5px">
                          ${roomRentMoney(total)}
                        </div>
                      `
                      : paidAmount <= 0
                        ? `
                          <div>
                            <button
                              type="button"
                              class="rr-payment-btn is-payment-entry"
                              onclick="recordRoomRentPayment('${room.id}', '${month}', 'partial')"
                            >
                              + Nhập tiền đã nhận
                            </button>
                            <button
                              type="button"
                              class="rr-payment-btn"
                              style="background:var(--income);color:#fff;border-color:var(--income)"
                              onclick="recordRoomRentPayment('${room.id}', '${month}', 'full')"
                            >
                              ✓ Thu đủ
                            </button>
                          </div>
                        `
                        : `
                          <div style="display:grid;gap:7px">
                            <button
                              type="button"
                              class="rr-payment-btn is-payment-incomplete"
                              onclick="openRoomPaymentDetail('${room.id}', '${month}')"
                            >
                              ⚠ Chưa thanh toán đủ
                            </button>
                            <button
                              type="button"
                              class="rr-payment-btn"
                              style="background:var(--income);color:#fff;border-color:var(--income)"
                              onclick="recordRoomRentPayment('${room.id}', '${month}', 'full')"
                            >
                              ✓ Thu đủ
                            </button>
                          </div>
                        `
                }
              </td>
            </tr>
          `,
              )
              .join("");
          }

          // Tổng cộng cuối bảng.
          const foot = document.getElementById(`roomRentSummaryFoot_${suffix}`);

          if (foot) {
            foot.innerHTML = `
        <tr>
          <th style="text-align:left;padding:10px 8px">
            Tổng cộng
          </th>

          <th style="text-align:right;padding:10px 8px">
            ${totalElectricityUsage.toLocaleString("vi-VN")} kWh
          </th>

          <th style="text-align:right;padding:10px 8px">
            ${roomRentMoney(totalElectricityAmount)}
          </th>

          <th style="text-align:right;padding:10px 8px">
            ${totalWaterUsage.toLocaleString("vi-VN")} m³
          </th>

          <th style="text-align:right;padding:10px 8px">
            ${roomRentMoney(totalWaterAmount)}
          </th>

          <th style="text-align:right;padding:10px 8px">
            ${roomRentMoney(totalRoomBillAmount)}
          </th>

          <th style="text-align:center;padding:10px 8px">
            ${paidCount}/${rows.length}
          </th>
        </tr>
      `;
          }
        });
      }
      /* =====================================
   ROOM RENT PAYMENT MODAL
===================================== */

      window.closeRoomPaymentModal = function () {
        const modal = document.getElementById("roomPaymentModal");

        if (modal) {
          modal.classList.remove("show");
          modal.setAttribute("aria-hidden", "true");
        }

        roomPaymentModalData = null;
      };

      function formatRoomPaymentInput(value) {
        const digits = String(value || "").replace(/\D/g, "");

        return digits ? Number(digits).toLocaleString("vi-VN") : "";
      }

      // Số đã nhận của đúng nguồn đang chọn trong ô "Nguồn tiền nhận"
      function roomSlotAmount(value) {
        const { paidCash, paidBank, paidByBank } = roomPaymentModalData;
        const { source, bankId } = parseSourceValue(value);
        if (source === "cash") return paidCash;
        if (bankId) return Number(paidByBank[bankId] || 0);
        return Math.max(
          0,
          paidBank -
            Object.values(paidByBank).reduce(
              (sum, amount) => sum + Number(amount || 0),
              0,
            ),
        );
      }

      function updateRoomPaymentPreview() {
        const input = document.getElementById("roomPaymentAmount");

        if (!input || !roomPaymentModalData) return;

        const amount = Number(input.value.replace(/\D/g, "") || 0);

        const { total, paidAmount, paidCash, paidBank, unclassified, mode } =
          roomPaymentModalData;

        let nextPaidAmount;

        if (mode === "edit") {
          const source =
            document.getElementById("roomPaymentSource")?.value || "cash";

          nextPaidAmount = paidAmount - roomSlotAmount(source) + amount;
        } else {
          nextPaidAmount = paidAmount + amount;
        }

        const remaining = Math.max(0, total - nextPaidAmount);

        const remainingElement = document.getElementById(
          "roomPaymentRemaining",
        );

        remainingElement.textContent = roomRentMoney(remaining);

        remainingElement.style.color =
          remaining === 0 ? "var(--income)" : "var(--text)";
      }

      document
        .getElementById("roomPaymentAmount")
        ?.addEventListener("input", function () {
          this.value = formatRoomPaymentInput(this.value);

          updateRoomPaymentPreview();
        });
      document
        .getElementById("roomPaymentSource")
        ?.addEventListener("change", function () {
          try {
            localStorage.setItem("moneyLogLastRoomPaymentSource", this.value);
          } catch (_) {}

          if (!roomPaymentModalData) return;

          // Khi chỉnh sửa, hiển thị số tiền hiện có của nguồn được chọn
          if (roomPaymentModalData.mode === "edit") {
            const source = this.value;

            const amount = roomSlotAmount(source);

            document.getElementById("roomPaymentAmount").value =
              formatRoomPaymentInput(amount);
          }

          updateRoomPaymentPreview();
        });
      window.fillRoomPaymentRemaining = function () {
        if (!roomPaymentModalData) return;
        const amount = Math.max(
          0,
          roomPaymentModalData.total - roomPaymentModalData.paidAmount,
        );
        const input = document.getElementById("roomPaymentAmount");
        if (!input) return;
        input.value = formatRoomPaymentInput(amount);
        updateRoomPaymentPreview();
      };

      window.recordRoomRentPayment = async function (roomId, month, mode) {
        if (!isAppUnlocked || !currentAccountId) return;

        const room = roomRentRooms.find((item) => item.id === roomId);

        const bill = roomRentBills.find(
          (item) => item.roomId === roomId && item.month === month,
        );

        if (!room || !bill) return;

        const total = Number(bill.total || 0);

        if (!Number.isSafeInteger(total) || total <= 0) {
          await window.showAppDialog({
            title: "Hóa đơn không hợp lệ",
            message: "Vui lòng kiểm tra lại tổng tiền hóa đơn.",
            type: "warning",
          });

          return;
        }

        const legacyPaid =
          Array.isArray(room.paidMonths) && room.paidMonths.includes(month);

        const paidAmount = Number(bill.paidAmount ?? (legacyPaid ? total : 0));

        const paidCash = Number(bill.paidCash || 0);
        const paidBank = Number(bill.paidBank || 0);

        const unclassified = Math.max(0, paidAmount - paidCash - paidBank);

        const isFullPayment = mode === "full";
        const paymentMode = mode === "edit" ? "edit" : "add";

        if (isFullPayment && paidAmount >= total) {
          await window.showAppDialog({
            title: "Đã thanh toán đủ",
            message: "Hóa đơn này đã được thanh toán đầy đủ.",
            type: "info",
          });

          return;
        }

        roomPaymentModalData = {
          roomId,
          month,
          room,
          bill,
          total,
          paidAmount,
          paidCash,
          paidBank,
          paidByBank: { ...(bill.paidByBank || {}) },
          unclassified,
          mode: paymentMode,
          accountId: currentAccountId,
          isFullPayment,
        };

        const modal = document.getElementById("roomPaymentModal");

        document.getElementById("roomPaymentModalTitle").textContent =
          paymentMode === "edit"
            ? "💵 Điều chỉnh thanh toán"
            : isFullPayment
              ? "💵 Thanh toán phần còn lại"
              : "💵 Ghi nhận thanh toán";

        document.getElementById("roomPaymentModalSubtitle").textContent =
          `${room.name} · Tháng ${month}`;

        document.getElementById("roomPaymentTotal").textContent =
          roomRentMoney(total);

        document.getElementById("roomPaymentPrevious").textContent =
          `Đã nhận trước đó: ${roomRentMoney(paidAmount)}`;

        document.getElementById("roomPaymentAmountLabel").textContent =
          paymentMode === "edit"
            ? "Số tiền của nguồn được chọn"
            : "Số tiền vừa nhận";

        const sourceSelect = document.getElementById("roomPaymentSource");

        let preferredSource = "cash";
        try {
          preferredSource =
            localStorage.getItem("moneyLogLastRoomPaymentSource") || "cash";
        } catch (_) {}
        fillSourceSelect("roomPaymentSource", preferredSource);
        sourceSelect.value = preferredSource;

        const input = document.getElementById("roomPaymentAmount");

        if (paymentMode === "edit") {
          input.value = formatRoomPaymentInput(paidCash);
        } else if (isFullPayment) {
          input.value = formatRoomPaymentInput(Math.max(0, total - paidAmount));
        } else {
          input.value = "";
        }

        document.getElementById("roomPaymentSaveBtn").textContent =
          paymentMode === "edit" ? "Lưu thay đổi" : "Lưu thanh toán";

        const remainingToCollect = Math.max(0, total - paidAmount);
        const fillRemainingBtn = document.getElementById(
          "roomPaymentFillRemainingBtn",
        );
        if (fillRemainingBtn) {
          fillRemainingBtn.textContent = `Đủ ${roomRentMoney(remainingToCollect)}`;
          fillRemainingBtn.style.display = paymentMode === "edit" ? "none" : "";
        }

        updateRoomPaymentPreview();

        modal.classList.add("show");
        modal.setAttribute("aria-hidden", "false");

        setTimeout(() => input.focus(), 100);
      };
      /* =====================================
   SAVE ROOM RENT PAYMENT
===================================== */

      window.saveRoomPaymentModal = async function () {
        if (!roomPaymentModalData) return;

        const data = roomPaymentModalData;

        const input = document.getElementById("roomPaymentAmount");

        const amount = Number(input.value.replace(/\D/g, "") || 0);

        const selected =
          document.getElementById("roomPaymentSource")?.value || "cash";
        const { source, bankId } = parseSourceValue(selected);

        if (!Number.isSafeInteger(amount) || amount <= 0) {
          await window.showAppDialog({
            title: "Số tiền không hợp lệ",
            message: "Vui lòng nhập số tiền lớn hơn 0.",
            type: "warning",
          });

          return;
        }

        let nextCash = data.paidCash;
        let nextBank = data.paidBank;
        const nextByBank = { ...data.paidByBank };

        // "edit": thay số tiền của nguồn đang chọn; còn lại: cộng thêm
        const before = roomSlotAmount(selected);
        const after = data.mode === "edit" ? amount : before + amount;

        if (source === "cash") {
          nextCash = after;
        } else {
          nextBank += after - before;
          if (bankId) nextByBank[bankId] = after;
        }

        const nextPaidAmount = data.unclassified + nextCash + nextBank;

        if (nextPaidAmount > data.total) {
          await window.showAppDialog({
            title: "Số tiền vượt quá hóa đơn",
            message:
              `Tổng hóa đơn chỉ là ${roomRentMoney(data.total)}.\n\n` +
              "Vui lòng kiểm tra lại số tiền đã nhận.",
            type: "warning",
          });

          return;
        }

        if (
          !isAppUnlocked ||
          !currentAccountId ||
          currentAccountId !== data.accountId
        ) {
          closeRoomPaymentModal();
          return;
        }

        closeRoomPaymentModal();

        await saveRoomRentPayment(
          data.room,
          data.bill,
          data.month,
          nextPaidAmount,
          data.accountId,
          {
            paidCash: nextCash,
            paidBank: nextBank,
            paidByBank: nextByBank,
          },
        );
      };

      /* =====================================
   FIREBASE PAYMENT UPDATE
===================================== */

      async function saveRoomRentPayment(
        room,
        bill,
        month,
        nextPaidAmount,
        accountId = currentAccountId,
        paymentBreakdown = {},
      ) {
        if (
          !isAppUnlocked ||
          !currentAccountId ||
          currentAccountId !== accountId
        ) {
          return;
        }

        try {
          const billRef = doc(db, "accounts", accountId, "roomBills", bill.id);

          const paidCash = Number(paymentBreakdown.paidCash || 0);
          const paidBank = Number(paymentBreakdown.paidBank || 0);
          const paidByBank =
            paymentBreakdown.paidByBank || bill.paidByBank || {};

          const paidAt =
            nextPaidAmount > Number(bill.paidAmount || 0)
              ? nowLocalDateTime()
              : bill.paidAt || "";

          await updateDoc(billRef, {
            paidAt,
            paidAmount: nextPaidAmount,
            paidCash,
            paidBank,
            paidByBank,
            updatedAt: serverTimestamp(),
          });

          roomRentBills = roomRentBills.map((item) =>
            item.id === bill.id
              ? {
                  ...item,
                  paidAt,
                  paidAmount: nextPaidAmount,
                  paidCash,
                  paidBank,
                  paidByBank,
                }
              : item,
          );

          renderRoomRentSummary();
          renderDashboard();

          await window.showAppDialog({
            title: "Đã cập nhật thanh toán",
            message:
              `Phòng ${room.name} - tháng ${month}\n\n` +
              `Đã nhận: ${roomRentMoney(nextPaidAmount)}\n` +
              `💵 Tiền mặt: ${roomRentMoney(paidCash)}\n` +
              `🏦 Ngân hàng: ${roomRentMoney(paidBank)}\n` +
              `Còn thiếu: ${roomRentMoney(Math.max(0, Number(bill.total || 0) - nextPaidAmount))}`,
            type: "success",
          });
        } catch (error) {
          console.error("Save room rent payment error:", error);

          await window.showAppDialog({
            title: "Không thể cập nhật thanh toán",
            message: error.message || "Vui lòng thử lại.",
            type: "error",
          });
        }
      }
      window.changeRoomRentSummaryMonth = function () {
        const summaryMonth = document.getElementById(
          "roomRentSummaryMonth",
        )?.value;

        const billMonth = document.getElementById("roomBillMonth");

        if (summaryMonth && billMonth) {
          billMonth.value = summaryMonth;
        }

        renderRoomRentSummary();
        void prepareRoomBillForSelection();
      };
      /* =====================================
   BILL HISTORY
===================================== */

      function renderRoomRentHistory() {
        const tbody = document.getElementById("roomRentHistoryBody");

        if (!tbody) return;

        const roomFilter =
          document.getElementById("roomHistoryFilter")?.value || "";

        const monthFilter =
          document.getElementById("roomHistoryMonth")?.value || "";

        const filteredBills = roomRentBills
          .filter((bill) => {
            if (roomFilter && bill.roomId !== roomFilter) {
              return false;
            }

            if (monthFilter && bill.month !== monthFilter) {
              return false;
            }

            return true;
          })
          .sort((a, b) => {
            const monthCompare = String(b.month || "").localeCompare(
              String(a.month || ""),
            );

            if (monthCompare !== 0) return monthCompare;

            return String(a.roomName || "").localeCompare(
              String(b.roomName || ""),
              "vi",
              { numeric: true },
            );
          });

        if (!filteredBills.length) {
          tbody.innerHTML = `
      <tr>
        <td colspan="6" class="rr-empty">
          Chưa có hóa đơn nào.
        </td>
      </tr>
    `;

          return;
        }

        tbody.innerHTML = filteredBills
          .map(
            (bill) => `
    <tr>
      <td>${roomRentEscapeHtml(bill.month)}</td>

      <td>
        <strong>
          ${roomRentEscapeHtml(bill.roomName)}
        </strong>
      </td>

      <td>
        ${Number(bill.electricityUsage || 0).toLocaleString("vi-VN")}
        kWh
        <br>
        <span style="color:var(--muted);font-size:12px">
          ${roomRentMoney(bill.electricityAmount)}
        </span>
      </td>

      <td>
        ${Number(bill.waterUsage || 0).toLocaleString("vi-VN")}
        m³
        <br>
        <span style="color:var(--muted);font-size:12px">
          ${roomRentMoney(bill.waterAmount)}
        </span>
      </td>

      <td>
        <strong style="color:var(--income)">
          ${roomRentMoney(bill.total)}
        </strong>
      </td>

      <td>
        <div class="rr-history-actions">

          <button
            class="rr-small-btn"
            onclick="editRoomRentBill('${bill.id}')"
          >
            ✏️
          </button>

          <button
            class="rr-small-btn danger"
            onclick="deleteRoomRentBill('${bill.id}')"
          >
            🗑️
          </button>

        </div>
      </td>
    </tr>
  `,
          )
          .join("");
      }
      window.renderRoomRentHistory = renderRoomRentHistory;

      window.editRoomRentBill = async function (id) {
        const bill = roomRentBills.find((item) => item.id === id);

        if (!bill) return;

        const roomSelect = document.getElementById("roomBillRoom");

        const monthInput = document.getElementById("roomBillMonth");

        if (roomSelect) roomSelect.value = bill.roomId;
        if (monthInput) monthInput.value = bill.month;

        editingRoomRentBillId = bill.id;

        fillRoomRentBillForm(bill);

        document.getElementById("saveRoomBillBtn").textContent =
          "💾 Cập nhật hóa đơn";

        document.getElementById("roomRentBillMessage").textContent =
          "Đang chỉnh sửa hóa đơn đã lưu.";

        const billSection = document.getElementById("roomRentBillSection");

        if (billSection) {
          billSection.open = true;
        }

        billSection?.scrollIntoView({
          behavior: "smooth",
          block: "start",
        });
      };

      window.deleteRoomRentBill = async function (id) {
        const bill = roomRentBills.find((item) => item.id === id);

        if (!bill) return;

        const accountId = currentAccountId;

        const confirmed = await window.showAppDialog({
          title: "Xóa hóa đơn?",
          message:
            `Bạn có chắc muốn xóa hóa đơn ${bill.roomName} - ${bill.month}?\n\n` +
            "Hóa đơn sẽ vào thùng rác, Admin có thể khôi phục.",
          type: "danger",
          confirm: true,
          confirmText: "Xóa hóa đơn",
        });

        if (!confirmed || currentAccountId !== accountId || !isAppUnlocked) return;

        try {
          const snapshot = await getDoc(getRoomRentBillRef(id));
          if (snapshot.exists()) {
            await moveRoomDocsToTrash(accountId, "roomBill", [
              { id, data: snapshot.data() },
            ]);
          }

          if (editingRoomRentBillId === id) {
            editingRoomRentBillId = null;
          }

          await loadRoomRentData();

          await window.showAppDialog({
            title: "Đã xóa hóa đơn",
            message: "Hóa đơn đã được xóa.",
            type: "success",
          });
        } catch (error) {
          await window.showAppDialog({
            title: "Không thể xóa hóa đơn",
            message: error.message || "",
            type: "error",
          });
        }
      };
      /* =====================================
         PAGE SWITCH
      ===================================== */

      const lastPageKey = () => "money_log_last_page_" + currentAccountId;

      // Mở lại trang lần trước của Account (nếu còn được phép xem)
      function restoreLastPage() {
        let page = "dashboard";
        try {
          page = localStorage.getItem(lastPageKey()) || page;
        } catch (_) {}
        const features =
          accounts.find((account) => account.id === currentAccountId)
            ?.features || {};
        if (
          !document.getElementById(page + "Page") ||
          features[page] === false ||
          (page === "notifications" && currentAccountRole !== "admin")
        )
          page = "dashboard";
        window.switchPage(page);
      }

      window.switchPage = function (page) {
        if (isAppUnlocked && currentAccountId) {
          try {
            localStorage.setItem(lastPageKey(), page);
          } catch (_) {}
        }
        document.querySelectorAll(".page").forEach((element) => {
          element.classList.remove("active");
        });

        document.querySelectorAll(".nav-btn").forEach((element) => {
          element.classList.remove("active");
        });

        document.getElementById(page + "Page").classList.add("active");

        const nav = document.querySelector(`.nav-btn[data-page="${page}"]`);
        if (nav) nav.classList.add("active");

        if (page === "settings") {
          updateSettingsAccountName();
          updateCategorySettingsAccountName();
          renderCategorySettings();

          void renderAdminAccountSettings();
        }

        if (page === "transactions") {
          renderTransactions();
        }

        if (page === "roomRent") {
          void loadRoomRentData();
        }
      };

      /* =====================================
         CHO MƯỢN
         Mỗi lần mượn / trả là một giao dịch chuyển tiền có loanId, nên số dư
         tự đúng mà không tính vào Thu, Chi.
      ===================================== */

      let loanModal = null; // { mode: "new" | "edit" | "repay" | "detail", loanId }

      function loanRoute(item) {
        const to = item.toSource === "loan" ? `🤝 ${item.borrower}` : getSourceLabel(item.toSource, item.toBankId);
        const from = item.fromSource === "loan" ? `🤝 ${item.borrower}` : getSourceLabel(item.fromSource, item.fromBankId);
        return `${from} → ${to}`;
      }

      function getLoans() {
        const loans = new Map();
        transactions.forEach((item) => {
          if (!item.loanId) return;
          const loan = loans.get(item.loanId) || { id: item.loanId, lent: 0, paid: 0, items: [] };
          loan.items.push(item);
          if (item.toSource === "loan") {
            loan.lend = item;
            loan.lent += Number(item.amount || 0);
          } else loan.paid += Number(item.amount || 0);
          loans.set(item.loanId, loan);
        });
        return [...loans.values()].map((loan) => {
          const info = loan.lend || loan.items[0];
          const left = Math.max(loan.lent - loan.paid, 0);
          return {
            ...loan,
            left,
            borrower: info.borrower || "—",
            date: info.date || "",
            dueDate: info.dueDate || "",
            note: info.note || "",
            overdue: left > 0 && Boolean(info.dueDate) && info.dueDate < getToday(),
          };
        });
      }

      function loanCardHtml(loan) {
        const due = loan.dueDate ? ` · hẹn ${formatDate(loan.dueDate)}` : "";
        return `
          <button type="button" class="card loan-item" onclick="openLoanDetail('${escapeHtml(loan.id)}')">
            <span class="loan-info">
              <strong>${escapeHtml(loan.borrower)}</strong>
              <small>${formatDate(loan.date)}${due}</small>
              ${loan.overdue ? '<em class="loan-late">Quá hạn</em>' : ""}
            </span>
            <span class="loan-money">
              <strong>${formatMoney(loan.left || loan.lent)}</strong>
              <small>${loan.left ? `trên ${formatMoney(loan.lent)}` : "Đã trả đủ"}</small>
            </span>
          </button>`;
      }

      function renderLoans() {
        const list = document.getElementById("loanList");
        if (!list) return;
        const loans = getLoans();
        const open = loans
          .filter((loan) => loan.left > 0)
          .sort((a, b) => Number(b.overdue) - Number(a.overdue) || b.date.localeCompare(a.date));
        const done = loans.filter((loan) => loan.left === 0);
        const total = open.reduce((sum, loan) => sum + loan.left, 0);
        const late = open.filter((loan) => loan.overdue).length;

        document.getElementById("loanTotal").textContent = formatMoney(total);
        list.innerHTML = open.length
          ? open.map(loanCardHtml).join("")
          : '<div class="empty-state">Chưa có ai đang mượn tiền.</div>';
        document.getElementById("loanDoneBox").hidden = !done.length;
        document.getElementById("loanDoneList").innerHTML = done.map(loanCardHtml).join("");

        const summary = document.getElementById("loanSummary");
        summary.hidden = !total;
        summary.innerHTML = `<span>🤝 Đang cho mượn${late ? ` <em class="loan-late">${late} quá hạn</em>` : ""}</span><strong>${formatMoney(total)}</strong>`;

        // Đang xem chi tiết mà dữ liệu đổi thì vẽ lại
        if (loanModal?.mode === "detail") renderLoanDetail();
      }

      const loanEl = (id) => document.getElementById(id);

      function showLoanModal(title, mode, loanId = null) {
        loanModal = { mode, loanId };
        loanEl("loanModalTitle").textContent = title;
        const detail = mode === "detail";
        loanEl("loanForm").hidden = detail;
        loanEl("loanDetail").hidden = !detail;
        loanEl("loanSaveBtn").hidden = detail;
        loanEl("loanModal").querySelectorAll("[data-loan-only]").forEach((field) => {
          field.hidden = !field.dataset.loanOnly.split(" ").includes(mode);
        });
        loanEl("loanModal").classList.add("show");
      }

      window.closeLoanModal = function () {
        loanModal = null;
        document.getElementById("loanModal")?.classList.remove("show");
      };

      function fillLoanForm({ name = "", amount = "", date = getToday(), due = "", note = "", source = "cash" }) {
        loanEl("loanName").value = name;
        loanEl("loanAmount").value = amount ? formatMoneyInput(amount) : "";
        loanEl("loanDate").value = date;
        loanEl("loanDue").value = due;
        loanEl("loanNote").value = note;
        loanEl("loanOld").checked = source === "none";
        fillSourceSelect("loanSource", source === "none" ? "cash" : source);
        loanEl("loanSource").disabled = source === "none";
      }

      window.openLoanForm = function (loanId = null) {
        const loan = loanId && getLoans().find((item) => item.id === loanId);
        if (loan) {
          fillLoanForm({
            name: loan.borrower,
            amount: loan.lent,
            date: loan.date,
            due: loan.dueDate,
            note: loan.note,
            source: loan.lend.fromSource === "none" ? "none" : sourceValue(loan.lend.fromSource, loan.lend.fromBankId),
          });
          showLoanModal("✏️ Sửa khoản cho mượn", "edit", loanId);
        } else {
          fillLoanForm({});
          showLoanModal("🤝 Cho mượn", "new");
        }
      };

      window.openLoanRepay = function (loanId) {
        const loan = getLoans().find((item) => item.id === loanId);
        if (!loan) return;
        fillLoanForm({ name: loan.borrower, amount: loan.left });
        showLoanModal(`💰 ${loan.borrower} trả tiền`, "repay", loanId);
      };

      window.openLoanDetail = function (loanId) {
        showLoanModal("🤝 Chi tiết", "detail", loanId);
        renderLoanDetail();
      };

      function renderLoanDetail() {
        const loan = getLoans().find((item) => item.id === loanModal.loanId);
        if (!loan) return window.closeLoanModal();
        const id = escapeHtml(loan.id);
        const history = [...loan.items]
          .sort((a, b) => String(a.date).localeCompare(String(b.date)))
          .map((item) => {
            const lend = item.toSource === "loan";
            const via = lend
              ? getSourceLabel(item.fromSource, item.fromBankId)
              : getSourceLabel(item.toSource, item.toBankId);
            return `<div class="loan-row">
              <span>${formatDate(item.date)} · ${lend ? "Cho mượn" : "Đã trả"}<small>${escapeHtml(via)}</small></span>
              <strong>${formatMoney(item.amount)}</strong>
              ${lend ? "" : `<button type="button" class="action-btn delete" onclick="deleteTransaction('${escapeHtml(item.id)}')">Xóa</button>`}
            </div>`;
          })
          .join("");

        loanEl("loanDetail").innerHTML = `
          <div class="loan-head"><strong>${escapeHtml(loan.borrower)}</strong> còn nợ <strong>${formatMoney(loan.left)}</strong></div>
          ${loan.dueDate ? `<div>Hẹn trả: ${formatDate(loan.dueDate)} ${loan.overdue ? '<em class="loan-late">Quá hạn</em>' : ""}</div>` : ""}
          ${loan.note ? `<div>Ghi chú: ${escapeHtml(loan.note)}</div>` : ""}
          <div class="loan-history">${history}</div>
          <div class="loan-actions">
            ${loan.left ? `<button type="button" class="primary-btn" onclick="openLoanRepay('${id}')">Thu nợ</button>` : ""}
            ${loan.lend ? `<button type="button" class="secondary-btn" onclick="openLoanForm('${id}')">Sửa</button>` : ""}
            <button type="button" class="secondary-btn" onclick="deleteLoan('${id}')">Xóa khoản</button>
          </div>`;
      }

      window.saveLoan = async function () {
        if (!db || !currentAccountId || !isAppUnlocked || !loanModal) return;
        const { mode, loanId } = loanModal;
        const loan = loanId && getLoans().find((item) => item.id === loanId);
        const warn = (message) =>
          window.showAppDialog({ title: "Kiểm tra lại", message, type: "warning" });

        const name = loanEl("loanName").value.trim();
        const amount = parseMoneyInput(loanEl("loanAmount").value.trim());
        const date = loanEl("loanDate").value;
        const old = mode !== "repay" && loanEl("loanOld").checked;

        if (mode !== "repay" && !name) return warn("Vui lòng nhập tên người mượn.");
        if (!Number.isSafeInteger(amount) || amount <= 0)
          return warn("Vui lòng nhập số tiền lớn hơn 0.");
        if (!date) return warn("Vui lòng chọn ngày.");
        if (!old && needsBankPick("loanSource")) return askBankPick();
        if (mode === "repay" && (!loan || amount > loan.left))
          return warn("Số tiền trả không được lớn hơn số còn nợ.");
        if (mode === "edit" && (!loan?.lend || amount < loan.paid))
          return warn("Số cho mượn không được nhỏ hơn số đã trả.");

        const picked = parseSourceValue(loanEl("loanSource").value);
        const button = loanEl("loanSaveBtn");
        button.disabled = true;

        try {
          let data;
          if (mode === "repay") {
            data = {
              type: "transfer", amount, date,
              fromSource: "loan", fromBankId: "",
              toSource: picked.source, toBankId: picked.bankId,
              loanId, borrower: loan.borrower, dueDate: loan.dueDate, note: "",
            };
          } else {
            data = {
              type: "transfer", amount, date,
              fromSource: old ? "none" : picked.source,
              fromBankId: old ? "" : picked.bankId,
              toSource: "loan", toBankId: "",
              loanId: loanId || `loan_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
              borrower: name,
              dueDate: loanEl("loanDue").value,
              note: loanEl("loanNote").value.trim(),
            };
          }

          if (mode === "edit") {
            const previous = loan.lend;
            await updateDoc(getAccountTransactionRef(previous.id), data);
            // Đổi tên / hẹn trả thì các lần trả cũng đổi theo
            await Promise.all(
              loan.items
                .filter((item) => item.id !== previous.id)
                .map((item) =>
                  updateDoc(getAccountTransactionRef(item.id), {
                    borrower: data.borrower,
                    dueDate: data.dueDate,
                  }),
                ),
            );
            await createAdminTransactionNotification("transaction_edited", previous.id, data, previous);
          } else {
            const ref = await addDoc(getAccountTransactionsRef(), {
              ...data,
              createdAt: serverTimestamp(),
            });
            await createAdminTransactionNotification("transaction_added", ref.id, data);
          }
          window.closeLoanModal();
        } catch (error) {
          console.error("Save loan error:", error);
          await window.showAppDialog({ title: "Không thể lưu", message: error.message || "", type: "error" });
        } finally {
          button.disabled = false;
        }
      };

      window.deleteLoan = async function (loanId) {
        const loan = getLoans().find((item) => item.id === loanId);
        const accountId = currentAccountId;
        if (!loan || !db || !isAppUnlocked) return;

        const confirmed = await window.showAppDialog({
          title: "Xóa khoản cho mượn?",
          message: `${loan.borrower} · ${formatMoney(loan.lent)}\n\nCả lịch sử trả tiền cũng vào thùng rác, Admin có thể khôi phục.`,
          type: "danger",
          confirm: true,
          confirmText: "Xóa khoản",
          cancelText: "Hủy",
        });
        if (!confirmed || currentAccountId !== accountId || !isAppUnlocked) return;

        try {
          const batch = writeBatch(db);
          loan.items.forEach(({ id, ...data }) => {
            batch.set(doc(db, "accounts", accountId, "trash", id), {
              data,
              deletedAt: serverTimestamp(),
              deletedByName: actorName(),
            });
            batch.delete(doc(db, "accounts", accountId, "transactions", id));
          });
          await batch.commit();
          window.closeLoanModal();
          for (const item of loan.items)
            await createAdminTransactionNotification("transaction_deleted", item.id, item);
        } catch (error) {
          console.error("Delete loan error:", error);
          await window.showAppDialog({ title: "Không thể xóa", message: error.message || "", type: "error" });
        }
      };

      document.getElementById("loanOld")?.addEventListener("change", (event) => {
        document.getElementById("loanSource").disabled = event.target.checked;
      });
      document.getElementById("loanAmount")?.addEventListener("input", (event) => {
        const digits = event.target.value.replace(/\D/g, "");
        event.target.value = digits ? formatMoneyInput(Number(digits)) : "";
      });

      /* =====================================
         RENDER EVERYTHING
      ===================================== */

      function renderEverything() {
        renderDashboard();
        renderTransactions();
        renderCategoryList();
        renderLoans();
      }

      /* =====================================
         DASHBOARD
      ===================================== */

      function renderDashboard() {
        const currentMonth = getCurrentMonth();

        // Lấy khoảng thời gian đang chọn
        const dateFrom =
          document.getElementById("dashboardFilterFrom")?.value || "";

        const dateTo =
          document.getElementById("dashboardFilterTo")?.value || "";

        // Chỉ lấy giao dịch nằm trong khoảng ngày được chọn
        const dashboardTransactions = transactions.filter((item) => {
          const date = String(item.date || "");

          if (dateFrom && date < dateFrom) return false;
          if (dateTo && date > dateTo) return false;

          return true;
        });

        // Hàm tính tổng theo nguồn tiền và loại giao dịch
        function getTransactionTotal(source, type, monthOnly = false) {
          return dashboardTransactions
            .filter((item) => {
              // Giao dịch cũ chưa có source mặc định là tiền mặt
              const itemSource = item.source || "cash";

              if (itemSource !== source) return false;

              if (item.type !== type) return false;
              // Chỉ tính giao dịch thuộc quỹ cá nhân
              if (getFundType(item) !== "personal") return false;
              if (
                monthOnly &&
                !String(item.date || "").startsWith(currentMonth)
              ) {
                return false;
              }

              return true;
            })
            .reduce((sum, item) => sum + Number(item.amount || 0), 0);
        }

        // ==============================
        // TIỀN MẶT
        // ==============================

        const cashIncome = getTransactionTotal("cash", "income");
        const cashExpense = getTransactionTotal("cash", "expense");

        const cashMonthExpense = getTransactionTotal("cash", "expense", true);
        const cashTransferOut = dashboardTransactions
          .filter(
            (item) =>
              item.type === "transfer" &&
              item.fromSource === "cash" &&
              getFundType(item) === "personal",
          )
          .reduce((sum, item) => sum + Number(item.amount || 0), 0);
        const cashTransferIn = dashboardTransactions
          .filter(
            (item) =>
              item.type === "transfer" &&
              item.toSource === "cash" &&
              getFundType(item) === "personal",
          )
          .reduce((sum, item) => sum + Number(item.amount || 0), 0);
        const cashBalance =
          cashIncome - cashExpense - cashTransferOut + cashTransferIn;
        // ==============================
        // NGÂN HÀNG
        // ==============================

        const bankIncome = getTransactionTotal("bank", "income");
        const bankExpense = getTransactionTotal("bank", "expense");

        const bankMonthExpense = getTransactionTotal("bank", "expense", true);
        const bankTransferOut = dashboardTransactions
          .filter(
            (item) =>
              item.type === "transfer" &&
              item.fromSource === "bank" &&
              getFundType(item) === "personal",
          )
          .reduce((sum, item) => sum + Number(item.amount || 0), 0);

        const bankTransferIn = dashboardTransactions
          .filter(
            (item) =>
              item.type === "transfer" &&
              item.toSource === "bank" &&
              getFundType(item) === "personal",
          )
          .reduce((sum, item) => sum + Number(item.amount || 0), 0);
        const bankBalance =
          bankIncome - bankExpense - bankTransferOut + bankTransferIn;
        // ==============================
        // TỔNG CỘNG
        // ==============================

        const totalIncome = cashIncome + bankIncome;
        const totalExpense = cashExpense + bankExpense;

        const totalBalance = cashBalance + bankBalance;

        const totalMonthExpense = cashMonthExpense + bankMonthExpense;
        // ==============================
        // THU TIỀN TRỌ
        // ==============================
        const rentTransactions = dashboardTransactions.filter(
          (item) => item.type === "income" && item.incomeKind === "rent",
        );

        // =====================================
        // TIỀN ĐÃ NHẬN TỪ QUẢN LÝ TIỀN PHÒNG
        // =====================================

        let roomRentCash = 0;
        let roomRentBank = 0;
        let roomRentUnclassified = 0;

        roomRentBills.forEach((bill) => {
          const room = roomRentRooms.find((item) => item.id === bill.roomId);

          const legacyPaid =
            Array.isArray(room?.paidMonths) &&
            room.paidMonths.includes(bill.month);

          const received = Number(
            bill.paidAmount ?? (legacyPaid ? bill.total || 0 : 0),
          );

          const cash = Number(bill.paidCash || 0);
          const bank = Number(bill.paidBank || 0);

          roomRentCash += cash;
          roomRentBank += bank;

          // Dữ liệu cũ chưa có nguồn tiền
          roomRentUnclassified += Math.max(0, received - cash - bank);
        });

        const roomRentReceived =
          roomRentCash + roomRentBank + roomRentUnclassified;

        // =====================================
        // TỔNG THU TIỀN TRỌ THEO NGUỒN
        // =====================================

        const rentIncomeCash =
          rentTransactions
            .filter((item) => (item.source || "cash") === "cash")
            .reduce((sum, item) => sum + Number(item.amount || 0), 0) +
          roomRentCash;

        const rentIncomeBank =
          rentTransactions
            .filter((item) => item.source === "bank")
            .reduce((sum, item) => sum + Number(item.amount || 0), 0) +
          roomRentBank;

        // =====================================
        // PHÂN LOẠI QUỸ CÁ NHÂN / TIỀN TRỌ
        // =====================================

        function sumFund(items, predicate) {
          return items
            .filter(predicate)
            .reduce((sum, item) => sum + Number(item.amount || 0), 0);
        }

        function getFundType(item) {
          if (item.type === "income") {
            return item.incomeKind === "rent" ? "rent" : "personal";
          }

          // Giao dịch cũ chưa có fundType mặc định là cá nhân
          return item.fundType === "rent" ? "rent" : "personal";
        }

        function getFundSourceTotal(fund, source, type) {
          return sumFund(
            dashboardTransactions,
            (item) =>
              item.type === type &&
              getFundType(item) === fund &&
              (item.source || "cash") === source,
          );
        }

        function getFundTransferTotal(fund, source, direction) {
          return sumFund(
            dashboardTransactions,
            (item) =>
              item.type === "transfer" &&
              getFundType(item) === fund &&
              (direction === "out"
                ? item.fromSource === source
                : item.toSource === source),
          );
        }

        function calculateFundBalance(fund) {
          const cashIncome = getFundSourceTotal(fund, "cash", "income");
          const bankIncome = getFundSourceTotal(fund, "bank", "income");

          const cashExpense = getFundSourceTotal(fund, "cash", "expense");
          const bankExpense = getFundSourceTotal(fund, "bank", "expense");

          const cashTransferOut = getFundTransferTotal(fund, "cash", "out");
          const cashTransferIn = getFundTransferTotal(fund, "cash", "in");

          const bankTransferOut = getFundTransferTotal(fund, "bank", "out");
          const bankTransferIn = getFundTransferTotal(fund, "bank", "in");

          const cash =
            cashIncome - cashExpense - cashTransferOut + cashTransferIn;

          const bank =
            bankIncome - bankExpense - bankTransferOut + bankTransferIn;

          return {
            cash,
            bank,
            total: cash + bank,
          };
        }

        const personalBalance = calculateFundBalance("personal");
        const rentBalance = calculateFundBalance("rent");

        const personalIncomeCash = getFundSourceTotal(
          "personal",
          "cash",
          "income",
        );

        const personalIncomeBank = getFundSourceTotal(
          "personal",
          "bank",
          "income",
        );

        const personalIncomeTotal = personalIncomeCash + personalIncomeBank;

        // const rentIncomeTotal = rentIncomeCash + rentIncomeBank + roomRentUnclassified;

        // const rentIncome = rentIncomeTotal;

        // =====================================
        // CHI THEO QUỸ CÁ NHÂN / TIỀN TRỌ
        // =====================================

        function getFundExpenseTotals(fund, monthOnly = false) {
          const items = dashboardTransactions.filter((item) => {
            if (item.type !== "expense" || getFundType(item) !== fund) {
              return false;
            }

            return (
              !monthOnly || String(item.date || "").startsWith(currentMonth)
            );
          });

          const cash = sumFund(
            items,
            (item) => (item.source || "cash") === "cash",
          );

          const bank = sumFund(
            items,
            (item) => (item.source || "cash") === "bank",
          );

          return {
            cash,
            bank,
            total: cash + bank,
          };
        }

        // Tổng chi
        const personalExpense = getFundExpenseTotals("personal");
        const rentExpense = getFundExpenseTotals("rent");

        // =====================================
        // SỐ DƯ QUỸ TIỀN TRỌ (THU - CHI)
        // =====================================

        const rentNetCash = rentIncomeCash - rentExpense.cash;
        const rentNetBank = rentIncomeBank - rentExpense.bank;

        // Phần thu cũ chưa phân loại vẫn được giữ nguyên
        const rentIncomeTotal =
          rentNetCash + rentNetBank + roomRentUnclassified;

        const rentIncome = rentIncomeTotal;
        // Chi tháng này
        const personalMonthExpense = getFundExpenseTotals("personal", true);
        const rentMonthExpense = getFundExpenseTotals("rent", true);
        // ==============================
        // HIỂN THỊ DASHBOARD
        // ==============================

        const dashboardValues = {
          // Số dư

          balanceTotalValue: totalBalance,
          balanceCashValue: cashBalance,
          balanceBankValue: bankBalance,

          rentIncomeValue: rentIncomeTotal,
          rentIncomeCashValue: rentNetCash,
          rentIncomeBankValue: rentNetBank,
          // Tổng thu
          incomeTotalValue: totalIncome,
          incomeCashValue: cashIncome,
          incomeBankValue: bankIncome,

          // Tổng chi
          expenseTotalValue: totalExpense,
          expenseCashValue: cashExpense,
          expenseBankValue: bankExpense,

          // Chi tháng này
          monthExpenseTotalValue: totalMonthExpense,
          monthExpenseCashValue: cashMonthExpense,
          monthExpenseBankValue: bankMonthExpense,
        };

        Object.entries(dashboardValues).forEach(([id, value]) => {
          const element = document.getElementById(id);

          if (!element) return;

          element.textContent = formatMoney(value);
        });
        renderFundSplitCards({
          personalBalance: {
            title: "👤 Tiền cá nhân",
            rows: [
              { label: "Tổng số dư", value: personalBalance.total },
              { label: "💵 Tiền mặt", value: personalBalance.cash },
              { label: "🏦 Ngân hàng", value: personalBalance.bank },
            ],
          },

          rentBalance: {
            title: "🏠 Tiền trọ",
            rows: [
              { label: "Tổng số dư", value: rentBalance.total },
              { label: "💵 Tiền mặt", value: rentBalance.cash },
              { label: "🏦 Ngân hàng", value: rentBalance.bank },
            ],
          },

          personalIncome: {
            title: "👤 Thu cá nhân",
            rows: [
              { label: "Tổng thu", value: personalIncomeTotal },
              { label: "💵 Tiền mặt", value: personalIncomeCash },
              { label: "🏦 Ngân hàng", value: personalIncomeBank },
            ],
          },

          rentIncome: {
            title: "🏠 Tiền trọ",
            rows: [
              { label: "Tổng số dư", value: rentIncomeTotal },
              { label: "💵 Tiền mặt", value: rentNetCash },
              { label: "🏦 Ngân hàng", value: rentNetBank },
            ],
          },
          // Tổng chi
          personalExpense: {
            title: "👤 Tiền cá nhân",
            rows: [
              { label: "Tổng chi", value: personalExpense.total },
              { label: "💵 Tiền mặt", value: personalExpense.cash },
              { label: "🏦 Ngân hàng", value: personalExpense.bank },
            ],
          },

          rentExpense: {
            title: "🏠 Tiền trọ",
            rows: [
              { label: "Tổng chi", value: rentExpense.total },
              { label: "💵 Tiền mặt", value: rentExpense.cash },
              { label: "🏦 Ngân hàng", value: rentExpense.bank },
            ],
          },

          // Chi tháng này
          personalMonthExpense: {
            title: "👤 Tiền cá nhân",
            rows: [
              { label: "Chi tháng này", value: personalMonthExpense.total },
              { label: "💵 Tiền mặt", value: personalMonthExpense.cash },
              { label: "🏦 Ngân hàng", value: personalMonthExpense.bank },
            ],
          },

          rentMonthExpense: {
            title: "🏠 Tiền trọ",
            rows: [
              { label: "Chi tháng này", value: rentMonthExpense.total },
              { label: "💵 Tiền mặt", value: rentMonthExpense.cash },
              { label: "🏦 Ngân hàng", value: rentMonthExpense.bank },
            ],
          },
        });
        // ==============================
        // MÀU SẮC SỐ DƯ
        // ==============================

        const balanceElements = [
          {
            id: "balanceTotalValue",
            value: totalBalance,
          },
          {
            id: "balanceCashValue",
            value: cashBalance,
          },
          {
            id: "balanceBankValue",
            value: bankBalance,
          },
        ];

        balanceElements.forEach(({ id, value }) => {
          const element = document.getElementById(id);

          if (!element) return;

          element.classList.remove("balance-positive", "balance-negative");

          // Bằng 0 thì giữ màu chữ thường
          if (value) element.classList.add(balanceClass(value));
        });

        // ==============================
        // CÁC PHẦN DASHBOARD KHÁC
        // ==============================

        renderWeeklyChart();
        renderCategoryList();
        renderSourceList();
        renderRecentTransactions();
        renderBankBalances();
      }
      function renderFundSplitCards(data) {
        const rentCard = document
          .getElementById("rentIncomeValue")
          ?.closest(".kpi");

        if (!rentCard) return;

        const splitBox = rentCard.querySelector(".kpi-split");

        if (!splitBox) return;

        splitBox.querySelector("#rentIncomeUnclassifiedRow")?.remove();
      }

      /* =====================================
         WEEKLY CHART
      ===================================== */

      function renderWeeklyChart() {
        const labels = [];
        const incomeData = [];
        const expenseData = [];

        for (let i = 6; i >= 0; i--) {
          const date = new Date();
          date.setDate(date.getDate() - i);

          const dateString = toDateString(date);
          labels.push(formatShortDate(date));

          const income = transactions
            .filter(
              (item) => item.date === dateString && item.type === "income",
            )
            .reduce((sum, item) => sum + Number(item.amount || 0), 0);

          const expense = transactions
            .filter(
              (item) => item.date === dateString && item.type === "expense",
            )
            .reduce((sum, item) => sum + Number(item.amount || 0), 0);

          incomeData.push(income);
          expenseData.push(expense);
        }

        const canvas = document.getElementById("weeklyChart");
        const styles = getComputedStyle(document.body);
        const token = (name) => styles.getPropertyValue(name).trim();

        if (weeklyChart) weeklyChart.destroy();

        weeklyChart = new Chart(canvas, {
          type: "bar",
          data: {
            labels,
            datasets: [
              {
                label: "Thu",
                data: incomeData,
                backgroundColor: token("--income"),
                borderRadius: 6,
              },
              {
                label: "Chi",
                data: expenseData,
                backgroundColor: token("--expense"),
                borderRadius: 6,
              },
            ],
          },
          options: {
            responsive: true,
            maintainAspectRatio: false,
            interaction: {
              mode: "index",
              intersect: false,
            },
            plugins: {
              legend: {
                position: "bottom",
                labels: {
                  color: token("--text"),
                },
              },
            },
            scales: {
              x: {
                grid: { display: false },
                ticks: { color: token("--muted") },
              },
              y: {
                beginAtZero: true,
                grid: { color: token("--border") },
                border: { display: false },
                ticks: {
                  color: token("--muted"),
                  callback: (value) => formatCompactMoney(value),
                },
              },
            },
          },
        });
      }

      /* =====================================
         CATEGORY LIST
      ===================================== */

      function renderCategoryList() {
        const container = document.getElementById("categoryList");

        if (!container) return;

        if (!accountCategories.length) {
          container.innerHTML = "";
          return;
        }

        const from =
          document.getElementById("dashboardFilterFrom")?.value ||
          document.getElementById("filterFrom")?.value ||
          "";

        const to =
          document.getElementById("dashboardFilterTo")?.value ||
          document.getElementById("filterTo")?.value ||
          "";

        const values = accountCategories.map((category) => {
          const amount = transactions
            .filter((item) => {
              if (item.type !== "expense") return false;

              if (item.category !== category.name) return false;

              if (from && String(item.date || "") < from) {
                return false;
              }

              if (to && String(item.date || "") > to) {
                return false;
              }

              return true;
            })
            .reduce((sum, item) => sum + Number(item.amount || 0), 0);

          return {
            name: category.name,
            amount,
          };
        });

        const max = Math.max(...values.map((item) => item.amount), 1);

        container.innerHTML = values
          .map((item) => {
            const width =
              item.amount > 0 ? Math.max(5, (item.amount / max) * 100) : 0;

            return `
        <div class="category-row">

          <div class="category-info">
            <div class="category-name">
              ${escapeHtml(item.name)}
            </div>

            <div class="category-bar">
              <div
                class="category-bar-fill"
                style="width:${width}%"
              ></div>
            </div>
          </div>

          <div class="category-amount">
            ${formatMoney(item.amount)}
          </div>

        </div>
      `;
          })
          .join("");
      }
      function renderSourceList() {
        const sources = [
          { key: "cash", label: "Tiền mặt", icon: "💵" },
          { key: "bank", label: "Ngân hàng", icon: "🏦" },
        ];

        const from =
          document.getElementById("dashboardFilterFrom")?.value ||
          document.getElementById("filterFrom")?.value ||
          "";

        const to =
          document.getElementById("dashboardFilterTo")?.value ||
          document.getElementById("filterTo")?.value ||
          "";

        const values = sources.map((source) => {
          const amount = transactions
            .filter((item) => {
              if (item.type !== "expense") return false;

              if ((item.source || "cash") !== source.key) {
                return false;
              }

              if (from && String(item.date || "") < from) {
                return false;
              }

              if (to && String(item.date || "") > to) {
                return false;
              }

              return true;
            })
            .reduce((sum, item) => sum + Number(item.amount || 0), 0);

          return {
            ...source,
            amount,
          };
        });

        const max = Math.max(...values.map((item) => item.amount), 1);

        const container = document.getElementById("sourceList");

        if (!container) return;

        container.innerHTML = values
          .map((item) => {
            const width =
              item.amount > 0 ? Math.max(5, (item.amount / max) * 100) : 0;

            return `
        <div class="category-row">
          <div class="category-icon">${item.icon}</div>

          <div class="category-info">
            <div class="category-name">
              ${escapeHtml(item.label)}
            </div>

            <div class="category-bar">
              <div
                class="category-bar-fill"
                style="width:${width}%"
              ></div>
            </div>
          </div>

          <div class="category-amount">
            ${formatMoney(item.amount)}
          </div>
        </div>
      `;
          })
          .join("");
      }

      /* =====================================
         RECENT TRANSACTIONS
      ===================================== */

      function renderRecentTransactions() {
        const container = document.getElementById("recentTransactions");

        const recent = [...transactions]
          .sort((a, b) =>
            String(b.date || "").localeCompare(String(a.date || "")),
          )
          .slice(0, 10);

        if (!recent.length) {
          container.innerHTML = `
            <div class="empty-state">Chưa có giao dịch nào.</div>
          `;
          return;
        }

        container.innerHTML = recent
          .map((item) => createTransactionItem(item))
          .join("");
      }

      function createTransactionItem(item) {
        const isIncome = item.type === "income";
        const isExpense = item.type === "expense";
        const isTransfer = item.type === "transfer";

        let title = "";
        let meta = "";
        let sign = "";
        let amountClass = "";

        // ==============================
        // ↔ CHUYỂN TIỀN
        // ==============================
        if (isTransfer) {
          title = item.note || (item.loanId ? `🤝 ${item.borrower}` : "Chuyển tiền");

          meta =
            `${formatDate(item.date)} · ` +
            `${escapeHtml(getSourceLabel(item.fromSource, item.fromBankId))} → ${escapeHtml(getSourceLabel(item.toSource, item.toBankId))}`;

          sign = "↔ ";
          amountClass = "";
        }

        // ==============================
        // 🟢 THU
        // ==============================
        else if (isIncome) {
          title =
            item.incomeKind === "rent"
              ? "🏠 Tiền trọ"
              : item.note || "Thu nhập";

          meta =
            `${formatDate(item.date)}` +
            (item.incomeKind === "rent" ? " · 🏠 Tiền trọ" : "") +
            ` · ${escapeHtml(getSourceLabel(item.source, item.bankId))}`;

          sign = "+";
          amountClass = "income";
        }

        // ==============================
        // 🔴 CHI
        // ==============================
        else {
          title = item.note || item.category || "Chi tiêu";

          meta =
            `${formatDate(item.date)}` +
            (item.category ? " · " + escapeHtml(item.category) : "") +
            ` · ${escapeHtml(getSourceLabel(item.source, item.bankId))}`;

          sign = "-";
          amountClass = "expense";
        }

        return `
    <div class="transaction-item">

      <div class="transaction-icon ${isTransfer ? "" : isIncome ? "income" : "expense"}">
        ${isTransfer ? "↔" : isIncome ? "🟢" : "🔴"}
      </div>

      <div class="transaction-info">
        <div class="transaction-name">
          ${escapeHtml(title)}
        </div>

        <div class="transaction-meta">
          ${meta}
        </div>
      </div>

      <div class="transaction-amount ${amountClass}">
        ${sign}${formatMoney(item.amount)}
      </div>

    </div>
  `;
      }

      /* =====================================
         FILTER
      ===================================== */

      function getFilteredTransactions() {
        const from = document.getElementById("filterFrom").value;
        const to = document.getElementById("filterTo").value;
        const type = document.getElementById("filterType").value;
        const category = document.getElementById("filterCategory").value;
        const source = document.getElementById("filterSource").value;

        const search = document
          .getElementById("filterSearch")
          .value.toLowerCase()
          .trim();

        return transactions
          .filter((item) => {
            if (from && String(item.date || "") < from) return false;
            if (to && String(item.date || "") > to) return false;
            if (type !== "all" && item.type !== type) return false;
            if (category !== "all" && item.category !== category) return false;
            if (source !== "all") {
              const wanted = parseSourceValue(source);
              const sides =
                item.type === "transfer"
                  ? [
                      [item.fromSource, item.fromBankId],
                      [item.toSource, item.toBankId],
                    ]
                  : [[item.source || "cash", item.bankId]];
              if (
                !sides.some(
                  ([from, id]) =>
                    from === wanted.source &&
                    (!wanted.bankId || id === wanted.bankId),
                )
              )
                return false;
            }
            if (search) {
              const haystack = [
                item.note,
                item.category,
                item.date,
                item.type === "income" && item.incomeKind === "rent"
                  ? "tiền trọ thu tiền trọ rent"
                  : "",
                item.type === "transfer" && !item.loanId ? "chuyển tiền transfer" : "",
                item.loanId ? `cho mượn thu nợ ${item.borrower}` : "",
                getSourceLabel(item.source, item.bankId),
                getSourceLabel(item.fromSource, item.fromBankId),
                getSourceLabel(item.toSource, item.toBankId),
              ]
                .filter(Boolean)
                .join(" ")
                .toLowerCase();

              if (!haystack.includes(search)) return false;
            }

            return true;
          })
          .sort((a, b) =>
            String(b.date || "").localeCompare(String(a.date || "")),
          );
      }

      /* =====================================
         RENDER TABLE
      ===================================== */

      function renderTransactions() {
        const filtered = getFilteredTransactions();
        const tbody = document.getElementById("transactionTableBody");

        let income = 0;
        let expense = 0;

        filtered.forEach((item) => {
          const amount = Number(item.amount || 0);

          if (item.type === "income") {
            income += amount;
          } else if (item.type === "expense") {
            expense += amount;
          }
        });

        document.getElementById("rangeIncome").textContent =
          formatMoney(income);
        document.getElementById("rangeExpense").textContent =
          formatMoney(expense);
        document.getElementById("rangeCount").textContent = filtered.length;

        if (!filtered.length) {
          tbody.innerHTML = `
            <tr>
<td colspan="7" class="empty-state">
                  Không có giao dịch nào trong khoảng này.
              </td>
            </tr>
          `;
          return;
        }

        tbody.innerHTML = filtered
          .map((item) => {
            const isIncome = item.type === "income";
            const isExpense = item.type === "expense";
            const isTransfer = item.type === "transfer";
            const safeId = escapeHtml(item.id);

            return `
            <tr>
              <td>${formatDate(item.date)}</td>
              <td>
               <span
  class="type-badge ${isTransfer ? "" : isIncome ? "income" : "expense"}"
>
  ${item.loanId ? (item.toSource === "loan" ? "🤝 Cho mượn" : "🤝 Thu nợ") : isTransfer ? "↔ Chuyển tiền" : isIncome ? "🟢 Thu" : "🔴 Chi"}
</span>
              </td>
           <td>
  ${item.type === "transfer" ? `<span class="category-badge">${item.loanId ? "🤝 " + escapeHtml(item.borrower) : "↔ Nội bộ"}</span>` : item.type === "income" && item.incomeKind === "rent" ? `<span class="category-badge">🏠 Tiền trọ</span>` : item.category ? `<span class="category-badge">${escapeHtml(item.category)}</span>` : "—"}
</td>

<td>
  <span class="category-badge">
    ${escapeHtml(item.type === "transfer" ? loanRoute(item) : getSourceLabel(item.source, item.bankId))}
  </span>
</td>

<td>${escapeHtml(item.note || "—")}</td>
              <td>
               <strong
  style="
    color:${isTransfer ? "var(--text)" : isIncome ? "var(--income)" : "var(--expense)"}
  "
>
  ${isTransfer ? "↔ " : isIncome ? "+" : "-"}${formatMoney(item.amount)}
</strong>
              </td>
              <td>
                <div class="actions">
                  <button class="action-btn" data-edit-id="${safeId}">Sửa</button>
                  <button class="action-btn delete" data-delete-id="${safeId}">Xóa</button>
                </div>
              </td>
            </tr>
          `;
          })
          .join("");

        // Gắn sự kiện bằng listener thay vì nhúng ID trực tiếp vào onclick.
        tbody.querySelectorAll("[data-edit-id]").forEach((button) => {
          button.addEventListener("click", () => {
            window.editTransaction(button.dataset.editId);
          });
        });

        tbody.querySelectorAll("[data-delete-id]").forEach((button) => {
          button.addEventListener("click", () => {
            window.deleteTransaction(button.dataset.deleteId);
          });
        });
      }

      /* =====================================
   FILTER EVENTS
===================================== */

      // =====================================
      // SHARED DATE FILTER
      // =====================================

      ["filterFrom", "filterTo"].forEach((id) => {
        const element = document.getElementById(id);

        if (!element) return;

        element.addEventListener("input", () => {
          applySharedDateFilter("transactions");
        });

        element.addEventListener("change", () => {
          applySharedDateFilter("transactions");
        });
      });

      ["dashboardFilterFrom", "dashboardFilterTo"].forEach((id) => {
        const element = document.getElementById(id);

        if (!element) return;

        element.addEventListener("input", () => {
          applySharedDateFilter("dashboard");
        });

        element.addEventListener("change", () => {
          applySharedDateFilter("dashboard");
        });
      });

      // =====================================
      // OTHER TRANSACTION FILTERS
      // =====================================

      ["filterType", "filterCategory", "filterSource", "filterSearch"].forEach(
        (id) => {
          const element = document.getElementById(id);

          if (!element) return;

          element.addEventListener("input", renderTransactions);
          element.addEventListener("change", renderTransactions);
        },
      );

      /* =====================================
         DARK MODE
      ===================================== */

      window.toggleTheme = function () {
        const isDark = document.body.classList.toggle("dark");
        document.documentElement.style.colorScheme = isDark ? "dark" : "light";
        document.documentElement.style.background = isDark ? "#0a131b" : "#f2f7fa";
        document
          .querySelector('meta[name="theme-color"]')
          ?.setAttribute("content", isDark ? "#0a131b" : "#f2f7fa");
        updateThemeButton();
        renderWeeklyChart();
      };

      // Luôn mở ở dark mode; nút đổi theme chỉ có tác dụng đến khi tải lại.
      function loadTheme() {
        document.body.classList.add("dark");
        updateThemeButton();
      }

      function updateThemeButton() {
        const button = document.getElementById("themeBtn");
        const isDark = document.body.classList.contains("dark");
        button.textContent = isDark ? "☀️ Giao diện sáng" : "🌙 Giao diện tối";
      }

      /* =====================================
         HELPERS
      ===================================== */
      window.addCategory = addCategory;

      /* =====================================
         KHOẢN LẶP HẰNG THÁNG + NHẮC SAO LƯU
      ===================================== */
      const BACKUP_REMIND_DAYS = 7;
      let recurringItems = [];
      let recurringEditingId = null;
      let recurringPending = null;
      let recurringBusy = false;

      const recurringRef = (accountId) =>
        doc(db, "accounts", accountId, "settings", "recurring");
      const recurringReady = () =>
        Boolean(db) && isAppUnlocked && Boolean(currentAccountId);
      const currentFeatures = () =>
        accounts.find((item) => item.id === currentAccountId)?.features || {};

      async function fetchRecurring(accountId) {
        const snapshot = await getDoc(recurringRef(accountId));
        const items = snapshot.exists() ? snapshot.data().items : [];
        return Array.isArray(items) ? items : [];
      }

      // Đọc bản mới nhất rồi mới sửa, tránh ghi đè thay đổi từ máy khác
      async function changeRecurring(accountId, change) {
        const items = change(await fetchRecurring(accountId));
        await setDoc(
          recurringRef(accountId),
          { items, updatedAt: serverTimestamp() },
          { merge: true },
        );
        if (accountId === currentAccountId) {
          recurringItems = items;
          renderRecurring();
        }
      }

      async function refreshReminders() {
        const accountId = currentAccountId;
        recurringItems = [];
        resetRecurringForm();
        renderRecurring();
        renderBackupReminder();
        if (!recurringReady()) return;
        try {
          const items = await fetchRecurring(accountId);
          if (accountId !== currentAccountId || !isAppUnlocked) return;
          recurringItems = items;
          renderRecurring();
          resetRecurringForm();
        } catch (error) {
          console.error("Load recurring error:", error);
        }
      }

      function recurringDueItems() {
        const today = getToday();
        const month = today.slice(0, 7);
        const [year, number] = month.split("-").map(Number);
        const lastDay = new Date(year, number, 0).getDate();
        const day = Number(today.slice(8));
        return recurringItems.filter(
          (item) =>
            item.doneMonth !== month &&
            (!item.startMonth || item.startMonth <= month) &&
            Math.min(item.day, lastDay) <= day,
        );
      }

      function renderRecurring() {
        const list = document.getElementById("recurringList");
        const due = document.getElementById("recurringDue");
        const label = (item) =>
          `<strong>${escapeHtml(item.name)}</strong>
           <span class="${item.type === "income" ? "income" : "expense"}">${item.type === "income" ? "+" : "−"}${formatMoney(item.amount)}</span>`;

        list.innerHTML = recurringItems.length
          ? recurringItems
              .map(
                (item) => `
              <div class="recurring-row">
                <div class="recurring-info">${label(item)}<small>Ngày ${Number(item.day)} hằng tháng</small></div>
                <button type="button" class="secondary-btn" data-recurring="edit" data-id="${escapeHtml(item.id)}">✏️ Sửa</button>
                <button type="button" class="secondary-btn" data-recurring="delete" data-id="${escapeHtml(item.id)}">🗑️ Xóa</button>
              </div>`,
              )
              .join("")
          : '<div class="empty-state">Chưa có khoản lặp nào.</div>';

        const items =
          recurringReady() && currentFeatures().addTransaction !== false
            ? recurringDueItems()
            : [];
        due.innerHTML = items.length
          ? `<div class="card reminder-card">
              <div class="panel-title">🔁 Đến hạn tháng này (${items.length})</div>
              ${items
                .map(
                  (item) => `
                <div class="recurring-row">
                  <div class="recurring-info">${label(item)}<small>Ngày ${Number(item.day)}</small></div>
                  <button type="button" class="primary-btn" data-recurring="add" data-id="${escapeHtml(item.id)}">Thêm</button>
                  <button type="button" class="secondary-btn" data-recurring="skip" data-id="${escapeHtml(item.id)}">Bỏ qua tháng này</button>
                </div>`,
                )
                .join("")}
            </div>`
          : "";
      }

      // Danh mục và ngân hàng có thể tải xong sau form, nên cần đổ lại danh sách
      function fillRecurringSelects(category, source) {
        const form = document.getElementById("recurringForm");
        if (!form) return;
        const select = form.elements.category;
        const selected = category ?? select.value;
        const names = accountCategories.map((entry) => entry.name);
        if (category && !names.includes(category)) names.push(category);
        select.innerHTML = names
          .map((name) => `<option value="${escapeHtml(name)}">${escapeHtml(name)}</option>`)
          .join("");
        if (names.includes(selected)) select.value = selected;
        fillSourceSelect("recurringSource", source);
      }

      function resetRecurringForm(item) {
        const form = document.getElementById("recurringForm");
        recurringEditingId = item?.id || null;
        form.reset();
        fillRecurringSelects(item?.category || "", item?.source || "cash");

        // Lịch chọn ngày: khoản đang sửa hiện đúng ngày của nó, khoản mới là hôm nay
        let date = getToday();
        if (item) {
          const month = item.startMonth || date.slice(0, 7);
          const [year, number] = month.split("-").map(Number);
          const day = Math.min(item.day, new Date(year, number, 0).getDate());
          date = month + "-" + String(day).padStart(2, "0");
        }
        form.elements.date.value = date;
        form.elements.date.dataset.initial = date;
        if (item) {
          form.elements.name.value = item.name;
          form.elements.type.value = item.type;
          form.elements.amount.value = formatMoneyInput(item.amount);
          if (item.category) form.elements.category.value = item.category;
        }
        form.querySelector("[type=submit]").textContent = item
          ? "Lưu thay đổi"
          : "＋ Thêm khoản lặp";
        form.querySelector("[data-recurring-cancel]").hidden = !item;
        toggleRecurringCategory();
      }

      function toggleRecurringCategory() {
        const form = document.getElementById("recurringForm");
        form.querySelector("[data-recurring-category]").hidden =
          form.elements.type.value !== "expense";
      }

      async function submitRecurring(form) {
        if (!recurringReady() || recurringBusy) return;
        const name = form.elements.name.value.trim();
        const amount = parseMoneyInput(form.elements.amount.value.trim());
        const dateInput = form.elements.date;
        const previous = recurringItems.find((item) => item.id === recurringEditingId);
        // Không đổi ngày thì giữ nguyên (ví dụ ngày 31 không bị thành 28 ở tháng 2)
        const keepDate = previous && dateInput.value === dateInput.dataset.initial;
        const day = keepDate ? previous.day : Number(dateInput.value.slice(8));
        const startMonth = keepDate
          ? previous.startMonth || ""
          : dateInput.value.slice(0, 7);
        const type = form.elements.type.value;

        if (
          !name ||
          !Number.isSafeInteger(amount) ||
          amount <= 0 ||
          !Number.isInteger(day) ||
          day < 1 ||
          day > 31
        ) {
          await window.showAppDialog({
            title: "Chưa đủ thông tin",
            message: "Vui lòng nhập tên, số tiền lớn hơn 0 và chọn ngày.",
            type: "warning",
          });
          return;
        }

        const id = recurringEditingId || Date.now().toString(36);
        const values = {
          id,
          name,
          type,
          amount,
          day,
          startMonth,
          category: type === "expense" ? form.elements.category.value : "",
          source: form.elements.source.value,
        };
        recurringBusy = true;
        try {
          await changeRecurring(currentAccountId, (items) =>
            items.some((item) => item.id === id)
              ? items.map((item) => (item.id === id ? { ...item, ...values } : item))
              : [...items, values],
          );
          resetRecurringForm();
        } catch (error) {
          console.error("Save recurring error:", error);
          await window.showAppDialog({
            title: "Không thể lưu",
            message: error.message || "Lỗi không xác định.",
            type: "error",
          });
        } finally {
          recurringBusy = false;
        }
      }

      async function handleRecurringAction(action, id) {
        const item = recurringItems.find((entry) => entry.id === id);
        if (!item || !recurringReady() || recurringBusy) return;
        const month = getToday().slice(0, 7);

        if (action === "edit") {
          resetRecurringForm(item);
          document.getElementById("recurringForm").scrollIntoView({ block: "center" });
          return;
        }

        if (action === "add") {
          window.openAddModal();
          window.setTransactionType(item.type);
          document.getElementById("transactionAmount").value = formatMoneyInput(item.amount);
          document.getElementById("transactionNote").value = item.name;
          fillSourceSelect("transactionSource", item.source);
          if (item.type === "expense") {
            renderCategoryOptions(item.category);
            document.getElementById("transactionCategory").value = item.category;
          }
          recurringPending = { accountId: currentAccountId, id, month };
          return;
        }

        const confirmed = await window.showAppDialog({
          title: action === "delete" ? "Xóa khoản lặp?" : "Bỏ qua tháng này?",
          message: item.name,
          type: "warning",
          confirm: true,
          confirmText: action === "delete" ? "Xóa" : "Bỏ qua",
          cancelText: "Hủy",
        });
        if (!confirmed || !recurringReady()) return;

        try {
          await changeRecurring(currentAccountId, (items) =>
            action === "delete"
              ? items.filter((entry) => entry.id !== id)
              : items.map((entry) =>
                  entry.id === id ? { ...entry, doneMonth: month } : entry,
                ),
          );
        } catch (error) {
          console.error("Update recurring error:", error);
        }
      }

      // Gọi sau khi một giao dịch mới được lưu
      function completeRecurringPending() {
        const pending = recurringPending;
        recurringPending = null;
        if (!pending || pending.accountId !== currentAccountId) return;
        void changeRecurring(pending.accountId, (items) =>
          items.map((item) =>
            item.id === pending.id ? { ...item, doneMonth: pending.month } : item,
          ),
        ).catch((error) => console.error("Finish recurring error:", error));
      }

      /* ---------- Nhắc sao lưu (chỉ Admin) ---------- */
      function overdueBackups() {
        const limit = Date.now() - BACKUP_REMIND_DAYS * 24 * 60 * 60 * 1000;
        return accounts.filter(
          (account) => (account.lastBackupAt?.toMillis?.() || 0) < limit,
        );
      }

      function renderBackupReminder() {
        const box = document.getElementById("backupReminder");
        let snoozedUntil = 0;
        try {
          snoozedUntil = Number(localStorage.getItem("money_log_backup_snooze") || 0);
        } catch {}
        const overdue =
          canUseBackup() &&
          currentFeatures().backup !== false &&
          Date.now() > snoozedUntil
            ? overdueBackups()
            : [];

        box.innerHTML = overdue.length
          ? `<div class="card reminder-card">
              <div class="panel-title">💾 Đến lúc sao lưu</div>
              <div class="settings-description">Hơn ${BACKUP_REMIND_DAYS} ngày chưa sao lưu. Bấm vào tên để sao lưu.</div>
              <div class="reminder-actions">
                ${overdue
                  .map(
                    (account) =>
                      `<button type="button" class="primary-btn" data-backup-account="${escapeHtml(account.id)}">${escapeHtml(account.name || "Tài khoản")}</button>`,
                  )
                  .join("")}
                <button type="button" class="secondary-btn" data-backup-later>Để sau 3 ngày</button>
              </div>
            </div>`
          : "";
      }

      document.getElementById("dashReminders").addEventListener("click", async (event) => {
        const button = event.target.closest("button");
        if (!button) return;
        if (button.dataset.recurring) {
          await handleRecurringAction(button.dataset.recurring, button.dataset.id);
        } else if (button.hasAttribute("data-backup-later")) {
          try {
            localStorage.setItem("money_log_backup_snooze", String(Date.now() + 3 * 24 * 60 * 60 * 1000));
          } catch {}
          renderBackupReminder();
        } else if (button.dataset.backupAccount) {
          window.switchPage("settings");
          await renderAdminAccountSettings();
          const section = document.querySelector('details[data-feature="backup"]');
          section.open = true;
          document.getElementById("backupAccountSelect").value = button.dataset.backupAccount;
          section.scrollIntoView({ block: "start" });
        }
      });

      document.getElementById("recurringList").addEventListener("click", (event) => {
        const button = event.target.closest("[data-recurring]");
        if (button) void handleRecurringAction(button.dataset.recurring, button.dataset.id);
      });

      const recurringForm = document.getElementById("recurringForm");
      recurringForm.addEventListener("submit", (event) => {
        event.preventDefault();
        void submitRecurring(recurringForm);
      });
      recurringForm.addEventListener("keydown", (event) => {
        if (event.key === "Enter") event.stopPropagation();
      });
      // Tự chấm hàng nghìn khi gõ: 1.000.000
      recurringForm.elements.amount.addEventListener("input", (event) => {
        const digits = event.target.value.replace(/\D/g, "");
        event.target.value = digits ? Number(digits).toLocaleString("vi-VN") : "";
      });
      recurringForm.elements.type.addEventListener("change", toggleRecurringCategory);
      recurringForm
        .querySelector("[data-recurring-cancel]")
        .addEventListener("click", () => resetRecurringForm());

      function getToday() {
        return toDateString(new Date());
      }

      function toDateString(date) {
        const year = date.getFullYear();
        const month = String(date.getMonth() + 1).padStart(2, "0");
        const day = String(date.getDate()).padStart(2, "0");
        return year + "-" + month + "-" + day;
      }

      function getCurrentMonth() {
        return getToday().slice(0, 7);
      }

      function formatDate(dateString) {
        if (!dateString) return "—";

        const parts = String(dateString).split("-");
        if (parts.length !== 3) return dateString;

        return parts[2] + "/" + parts[1] + "/" + parts[0];
      }

      function formatShortDate(date) {
        return (
          String(date.getDate()).padStart(2, "0") +
          "/" +
          String(date.getMonth() + 1).padStart(2, "0")
        );
      }

      function formatMoney(value) {
        return Number(value || 0).toLocaleString("vi-VN") + " ₫";
      }

      function formatCompactMoney(value) {
        const number = Number(value || 0);

        if (Math.abs(number) >= 1000000) {
          return Math.round(number / 1000000) + "tr";
        }

        if (Math.abs(number) >= 1000) {
          return Math.round(number / 1000) + "k";
        }

        return number;
      }

      function getSourceLabel(source, bankId) {
        if (source === "loan") return "🤝 Cho mượn";
        if (source === "none") return "Không trừ số dư";
        return source === "bank"
          ? "🏦 " + (bankName(bankId) || "Ngân hàng")
          : "💵 Tiền mặt";
      }

      function escapeHtml(value) {
        return String(value ?? "")
          .replace(/&/g, "&amp;")
          .replace(/</g, "&lt;")
          .replace(/>/g, "&gt;")
          .replace(/"/g, "&quot;")
          .replace(/'/g, "&#039;");
      }

      function setFirebaseStatus(text, type = "") {
        const element = document.getElementById("firebaseStatus");
        element.textContent = text;
        element.className = "firebase-status";

        if (type) element.classList.add(type);
      }

      /* =====================================
         KEYBOARD / CLICK OUTSIDE MODALS
      ===================================== */

      // Popup -> hàm đóng. Thêm popup mới thì khai báo thêm một dòng ở đây.
      const MODAL_CLOSERS = {
        transactionModal: () => window.closeModal(),
        transferModal: () => window.closeTransferModal(),
        roomPaymentModal: () => window.closeRoomPaymentModal(),
        roomPaymentDetailBackdrop: () => window.closeRoomPaymentDetail(),
        roomRentRoomModal: () => window.closeRoomRentRoomModal(),
      };

      // Bấm ra vùng tối thì đóng. Phải bấm xuống VÀ thả ra đều ở vùng tối,
      // để lúc bôi đen chữ trong ô rồi lỡ thả chuột ra ngoài không bị đóng.
      Object.entries(MODAL_CLOSERS).forEach(([id, close]) => {
        const backdrop = document.getElementById(id);
        let pressedOutside = false;
        backdrop.addEventListener("pointerdown", (event) => {
          pressedOutside = event.target === backdrop;
        });
        backdrop.addEventListener("click", (event) => {
          if (pressedOutside && event.target === backdrop) close();
          pressedOutside = false;
        });
      });

      // Phím Esc: đóng hộp thoại trước, không có thì đóng popup đang mở.
      document.addEventListener("keydown", (event) => {
        if (event.key !== "Escape") return;

        const appDialog = document.getElementById("appDialogBackdrop");
        if (appDialog.classList.contains("show")) {
          window.closeAppDialog(false);
          return;
        }

        Object.entries(MODAL_CLOSERS).forEach(([id, close]) => {
          if (document.getElementById(id).classList.contains("show")) close();
        });
      });
      // Viết hoa sau khi gõ xong: sửa value giữa chừng làm hỏng bàn phím trên iPhone
      document.addEventListener("change", (e) => {
        if (e.target.tagName !== "INPUT") return;

        const input = e.target;

        // Bỏ qua input số, date, password, email...
        if (
          [
            "number",
            "date",
            "datetime-local",
            "time",
            "password",
            "email",
          ].includes(input.type)
        ) {
          return;
        }

        const value = input.value;

        const next = value.charAt(0).toUpperCase() + value.slice(1);
        if (next !== value) {
          input.value = next;
        }
      });

      /* =====================================
   ENTER KEY TO SAVE - GLOBAL MODAL
===================================== */

      document.addEventListener("keydown", function (event) {
        if (event.key !== "Enter") return;

        if (
          event.isComposing ||
          event.shiftKey ||
          event.ctrlKey ||
          event.altKey
        ) {
          return;
        }

        const target = event.target;

        // Không can thiệp khi nhập nhiều dòng
        if (target?.tagName === "TEXTAREA") return;
        if (target?.isContentEditable) return;

        // Không can thiệp vào select để tránh ảnh hưởng thao tác chọn
        if (target?.tagName === "SELECT") return;

        // Xác định modal đang mở
        const visible = (el) =>
          el &&
          el.getClientRects().length > 0 &&
          getComputedStyle(el).visibility !== "hidden";

        let saveButton = null;

        // Giao dịch thu / chi
        if (visible(document.getElementById("transactionModal"))) {
          saveButton = document.getElementById("saveTransactionBtn");
        }

        // Chuyển tiền
        else if (visible(document.getElementById("transferModal"))) {
          saveButton = document.getElementById("saveTransferBtn");
        }

        // Thêm / sửa phòng
        else if (visible(document.getElementById("roomRentRoomModal"))) {
          saveButton = document.getElementById("saveRoomBtn");
        }

        // Thanh toán phòng
        else if (visible(document.getElementById("roomPaymentModal"))) {
          saveButton = document.getElementById("roomPaymentSaveBtn");
        }

        // Tạo tài khoản
        else if (visible(document.getElementById("createAccountForm"))) {
          saveButton = document
            .getElementById("createAccountForm")
            ?.querySelector('button[onclick="createAccount()"]');
        }

        // Tính tiền phòng
        else if (visible(document.getElementById("roomRentBillSection"))) {
          saveButton = document.getElementById("saveRoomBillBtn");
        }

        // Thêm danh mục
        else if (target?.id === "newBankName") {
          event.preventDefault();
          window.addBank();
          return;
        }

        // Thêm danh mục
        else if (visible(document.getElementById("newCategoryName"))) {
          saveButton = document.getElementById("addCategoryBtn");
        }

        if (!saveButton || saveButton.disabled) return;

        event.preventDefault();
        event.stopPropagation();

        target?.blur?.(); // chốt ô đang gõ (viết hoa) trước khi lưu
        saveButton.click();
      });
      /* =====================================
         INITIAL
      ===================================== */

      loadTheme();

      updateTypeUI();

      // Mở lại trang lần trước sau khi tải lại
      if (isAppUnlocked) restoreLastPage();

;
// ===== GIAO DỊCH GỘP THEO NGÀY (chỉ hiển thị). Muốn bỏ: xoá hết khối này và khối CSS cùng tên. =====
// Đọc lại đúng các dòng bảng app đã vẽ; Sửa / Xóa bấm hộ nút gốc trong bảng.
(() => {
  const tbody = document.getElementById("transactionTableBody");
  const card = tbody?.closest(".table-card");
  if (!card) return;
  const list = document.createElement("div");
  list.className = "tx-days";
  card.after(list);
  card.classList.add("tx-source");

  const el = (tag, className, text) => {
    const node = document.createElement(tag);
    node.className = className;
    if (text !== undefined) node.textContent = text;
    return node;
  };
  const clean = (cell) => {
    const text = cell.textContent.trim();
    return text === "—" ? "" : text;
  };
  const money = (n) => (n > 0 ? "+" : n < 0 ? "-" : "") + Math.abs(n).toLocaleString("vi-VN") + " ₫";
  const dayLabel = (date) => {
    const fmt = (d) => d.toLocaleDateString("en-GB");
    const now = new Date();
    if (date === fmt(now)) return "Hôm nay, " + date.slice(0, 5);
    now.setDate(now.getDate() - 1);
    if (date === fmt(now)) return "Hôm qua, " + date.slice(0, 5);
    return date;
  };

  function render() {
    list.textContent = "";
    const rows = [...tbody.rows];
    if (rows.length === 1 && rows[0].cells.length === 1) {
      list.append(el("div", "card tx-empty", rows[0].textContent.trim()));
      return;
    }
    let day, group, totalNode, total;
    rows.forEach((row) => {
      const [date, type, category, source, note, amount, actions] = row.cells;
      const badge = type.querySelector(".type-badge");
      const kind = badge.classList.contains("income") ? "income" : badge.classList.contains("expense") ? "expense" : "transfer";

      if (date.textContent.trim() !== day) {
        day = date.textContent.trim();
        total = 0;
        const head = el("div", "tx-day-head");
        totalNode = el("span", "");
        head.append(el("span", "", dayLabel(day)), totalNode);
        group = el("div", "card tx-group");
        list.append(head, group);
      }
      const value = Number(amount.textContent.replace(/[^\d]/g, ""));
      if (kind === "income") total += value;
      if (kind === "expense") total -= value;
      totalNode.textContent = total ? money(total) : "";

      const fallback = { income: "Thu tiền", expense: "Chi tiền", transfer: "Chuyển tiền" }[kind];
      let title = clean(note) || (kind !== "transfer" && clean(category)) || fallback;
      const sub = el("div", "tx-sub");
      sub.append(...source.querySelector(".category-badge").cloneNode(true).childNodes);
      if (clean(note) && kind !== "transfer" && clean(category)) sub.append(" · " + clean(category));
      // Khoản cho mượn không gọi là "Chuyển tiền"
      if (!clean(note) && sub.textContent.includes("🤝"))
        title = sub.textContent.trim().startsWith("🤝") ? "Thu nợ" : "Cho mượn";

      const item = el("div", "tx-item " + kind);
      const main = el("button", "tx-main");
      main.type = "button";
      main.setAttribute("aria-expanded", "false");
      const text = el("span", "tx-text");
      text.append(el("span", "tx-title", title), sub);
      const sign = kind === "income" ? "+" : kind === "expense" ? "-" : "";
      main.append(
        el("span", "tx-icon", { income: "↙", expense: "↗", transfer: "⇄" }[kind]),
        text,
        el("span", "tx-amount", sign + value.toLocaleString("vi-VN") + " ₫"),
        el("span", "tx-more", "⋯"),
      );

      const tools = el("div", "tx-tools");
      tools.hidden = true;
      actions.querySelectorAll("button").forEach((original) => {
        const copy = el("button", original.className, original.textContent);
        copy.type = "button";
        copy.addEventListener("click", () => original.click());
        tools.append(copy);
      });
      main.addEventListener("click", () => {
        const open = tools.hidden;
        list.querySelectorAll(".tx-tools").forEach((t) => (t.hidden = true));
        list.querySelectorAll(".tx-main").forEach((b) => b.setAttribute("aria-expanded", "false"));
        tools.hidden = !open;
        main.setAttribute("aria-expanded", String(open));
      });
      item.append(main, tools);
      group.append(item);
    });
  }

  new MutationObserver(render).observe(tbody, { childList: true });
  render();
})();

;
// ===== POPUP TRÊN SAFARI iOS: khóa cuộn nền và né bàn phím =====
(() => {
  const mobile = matchMedia("(max-width: 760px)");
  const backdrops = [...document.querySelectorAll(".modal-backdrop, .rr-room-modal-backdrop")];
  const adminList = document.getElementById("adminAccountList");
  const adminRow = () => adminList?.querySelector('[data-admin-action-row][style*="table-row"]');
  const isOpen = () => backdrops.some((b) => b.classList.contains("show")) || Boolean(adminRow());
  let savedY = null;

  const typing = () =>
    Boolean(document.activeElement?.matches("input:not([type=checkbox]):not([type=radio]), textarea"));

  // Safari không thu nhỏ trang khi bàn phím mở, nên tự co popup theo phần còn nhìn thấy
  const fit = () => {
    const vv = window.visualViewport;
    if (!vv) return;
    const keyboard = savedY !== null && mobile.matches && typing() && vv.scale <= 1.01 && window.innerHeight - vv.height > 100;
    backdrops.forEach((b) => {
      b.style.top = keyboard ? vv.offsetTop + "px" : "";
      b.style.height = keyboard ? vv.height + "px" : "";
      b.style.bottom = keyboard ? "auto" : "";
      if (b.firstElementChild && b.id !== "appDialogBackdrop") {
        b.firstElementChild.style.maxHeight = keyboard ? vv.height - 8 + "px" : "";
      }
    });
    const panel = adminRow()?.querySelector(".admin-account-action-panel");
    if (panel) {
      panel.style.bottom = keyboard ? Math.max(0, window.innerHeight - vv.height - vv.offsetTop) + "px" : "";
      panel.style.maxHeight = keyboard ? vv.height - 8 + "px" : "";
    }
  };

  const sync = () => {
    const open = isOpen();
    if (open && savedY === null) {
      savedY = window.scrollY;
      document.body.classList.add("popup-open");
      Object.assign(document.body.style, { position: "fixed", top: -savedY + "px", left: "0", right: "0" });
    } else if (!open && savedY !== null) {
      const y = savedY;
      savedY = null;
      Object.assign(document.body.style, { position: "", top: "", left: "", right: "" });
      window.scrollTo({ top: y, behavior: "instant" });
      document.body.classList.remove("popup-open");
    }
    fit();
    watcher.takeRecords();
  };

  const watcher = new MutationObserver(sync);
  backdrops.forEach((b) => watcher.observe(b, { attributes: true, attributeFilter: ["class"] }));
  if (adminList) {
    watcher.observe(adminList, { childList: true, subtree: true, attributes: true, attributeFilter: ["style"] });
  }
  // fit() đổi style trong adminList: ngắt vòng lặp bằng cách bỏ các thay đổi do chính nó tạo ra
  const refit = () => {
    fit();
    watcher.takeRecords();
  };
  window.visualViewport?.addEventListener("resize", refit);
  window.visualViewport?.addEventListener("scroll", refit);

  // Bàn phím đóng xong, Safari (nhất là iOS 26) có thể để trang lệch khiến bấm không trúng:
  // cuộn nhẹ một nhịp để nó tính lại vị trí
  document.addEventListener("focusout", () => {
    setTimeout(() => {
      if (typing()) return;
      const y = window.scrollY;
      // Khi popup đang khóa nền thì trang không cuộn được, nên nới cao thêm 1px trong chốc lát
      document.documentElement.style.minHeight = "calc(100% + 1px)";
      window.scrollTo({ top: y + 1, behavior: "instant" });
      window.scrollTo({ top: y, behavior: "instant" });
      document.documentElement.style.minHeight = "";
      refit();
    }, 300);
  });
})();

      // Đặt cuối cùng: mọi biến và hàm ở trên phải sẵn sàng trước khi khôi phục phiên
      /* =====================================
   FIREBASE INITIALIZATION
===================================== */

      try {
        const app = initializeApp(firebaseConfig);

        db = getFirestore(app);

        setFirebaseStatus("● Đang kiểm tra tài khoản...", "");

        await initializeAccounts();
      } catch (error) {
        console.error("Firebase initialization error:", error);

        setFirebaseStatus("Lỗi kết nối Firebase", "error");

        showLockScreen(
          "Không thể khởi tạo Firebase.\n" +
            "Vui lòng kiểm tra cấu hình và tải lại trang.",
        );
      }

;
// ===== CHỐNG BẤM TRÙNG khi mạng chậm =====
[
  ["createAccount", "#createAccountForm .primary-btn"],
  ["saveRoomRentRoom", "#saveRoomBtn"],
].forEach(([name, selector]) => {
  const run = window[name];
  let busy = false;
  window[name] = async (...args) => {
    if (busy) return;
    busy = true;
    const button = document.querySelector(selector);
    if (button) button.disabled = true;
    try {
      await run(...args);
    } finally {
      busy = false;
      if (button) button.disabled = false;
    }
  };
});

;
// ===== KIỂM TRA BẢN CẬP NHẬT =====
(() => {
  const current = document.querySelector('meta[name="app-version"]').content;
  const button = document.getElementById("updateButton");
  const status = document.getElementById("updateStatus");
  let latest = null;
  let checkedAt = 0;
  let busy = false;

  document.getElementById("updateVersion").textContent = "Đang dùng: " + current;
  document.getElementById("appVersionLabel").textContent = "Phiên bản " + current;

  // Trả về phiên bản trên server, null nếu không kiểm tra được
  const readLatest = async () => {
    try {
      const response = await fetch(location.href, { cache: "no-store" });
      if (!response.ok) return null;
      return (await response.text()).match(/name="app-version" content="([^"]+)"/)?.[1] || null;
    } catch {
      return null;
    }
  };

  const show = () => {
    const available = Boolean(latest) && latest !== current;
    document
      .querySelectorAll('.nav-btn[data-page="settings"], .ios-tabs [data-tab="settings"], #updateButton')
      .forEach((element) => element.classList.toggle("has-update", available));
    button.closest(".update-card").hidden = !available;
      status.textContent = available ? "Có bản mới: " + latest : "Phiên bản ứng dụng";
  };

  const check = async () => {
    checkedAt = Date.now();
    const found = await readLatest();
    if (found) {
      latest = found;
      show();
    }
    return found;
  };

  // Tự kiểm tra khi quay lại app (tối đa 5 phút một lần) và mỗi 30 phút khi đang mở
  const autoCheck = () => {
    if (document.visibilityState === "visible" && Date.now() - checkedAt > 5 * 60 * 1000) {
      void check();
    }
  };
  document.addEventListener("visibilitychange", autoCheck);
  setInterval(autoCheck, 30 * 60 * 1000);
  void check();

  button.addEventListener("click", async () => {
    if (busy) return;
    busy = true;
    button.disabled = true;
    try {
      const found = await check();
      if (!found) {
        await window.showAppDialog({ title: "Không kiểm tra được", message: "Vui lòng kiểm tra mạng rồi thử lại.", type: "warning" });
      } else if (found === current) {
        await window.showAppDialog({ title: "Đã là bản mới nhất", message: "Phiên bản " + current, type: "success" });
      } else if (
        await window.showAppDialog({
          title: "Có bản cập nhật",
          message: "Cập nhật lên phiên bản " + found + "? Ứng dụng sẽ tải lại.",
          type: "warning",
          confirm: true,
          confirmText: "Cập nhật",
          cancelText: "Để sau",
        })
      ) {
        await fetch(location.href, { cache: "reload" }).catch(() => {});
        location.reload();
      }
    } finally {
      busy = false;
      button.disabled = false;
    }
  });
})();
