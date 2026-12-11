// ========【首頁更新日誌】 插入 changelog.html，僅顯示日期最新的五筆公開公告 ========
(() => {
    "use strict";

    const mount = document.getElementById("homeChangelogMount");
    if (!mount) return;

    // 首屏骨架淡出後，沿用相同佔位直到 changelog.html 載入完畢。
    const skeletonMarkup = window.L1nGSkeleton?.homeUpdates?.();
    if (skeletonMarkup) mount.innerHTML = skeletonMarkup;

    const english = document.documentElement.lang.toLowerCase().startsWith("en");
    const scriptURL = new URL(document.currentScript.src);
    const changelogURL = new URL("changelog.html", scriptURL);
    changelogURL.searchParams.set("v", scriptURL.searchParams.get("v") || "20261212-release-date-r2");
    const englishDate = new Intl.DateTimeFormat("en-US", { month: "short", day: "numeric", year: "numeric", timeZone: "UTC" });
    const errorMessage = english
        ? "Recent announcements are temporarily unavailable."
        : "目前無法載入最新更新。";

    async function insertChangelog() {
        try {
            const response = await fetch(changelogURL, { cache: "no-cache" });
            if (!response.ok) throw new Error("Changelog request failed");

            const source = new DOMParser().parseFromString(await response.text(), "text/html");
            const section = source.querySelector("[data-home-changelog]");
            const list = section?.querySelector(".home-updates-list");
            if (!section || !list) throw new Error("Changelog section missing");

            const releases = Array.from(list.children).filter(item =>
                item.matches("li[data-release-date]") &&
                (/^\d{4}-\d{2}-\d{2}$/.test(item.dataset.releaseDate) || (item.hasAttribute("data-release-preview") && item.dataset.releaseDate === "")) &&
                item.querySelector("a.home-update-link[href]")
            );
            if (!releases.length) throw new Error("No public releases");

            releases.sort((a, b) => Number(b.hasAttribute("data-release-preview")) - Number(a.hasAttribute("data-release-preview")) || b.dataset.releaseDate.localeCompare(a.dataset.releaseDate));
            list.replaceChildren(...releases.slice(0, 5));
            for (const [index, item] of Array.from(list.children).entries()) {
                item.style.setProperty("--release-index", index);
                // Use the canonical release date even if an older preview fragment is cached.
                const date = item.querySelector("time.home-update-date");
                if (english && date && /^\d{4}-\d{2}-\d{2}$/.test(item.dataset.releaseDate)) {
                    date.textContent = englishDate.format(new Date(item.dataset.releaseDate + "T00:00:00Z"));
                }
            }

            const imported = document.importNode(section, true);
            mount.replaceChildren(imported);
            if (!window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
                imported.classList.add("is-loaded");
            }
        } catch (_) {
            const message = document.createElement("p");
            message.className = "home-changelog-loading";
            message.textContent = errorMessage;
            mount.replaceChildren(message);
        } finally {
            mount.setAttribute("aria-busy", "false");
        }
    }

    insertChangelog();
})();
