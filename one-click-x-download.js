// ==UserScript==
// @name         One-Click X/Twitter Media Downloader (Android/iPhone support)
// @name:en      One-Click X/Twitter Media Downloader (Android/iPhone support)
// @name:ja      X/Twitter メディア一括ダウンローダー（iPhone/Android 対応)
// @name:zh-CN   X/Twitter 媒体批量下载器 (支持 iPhone/Android)
// @name:zh-TW   X/Twitter 媒體批量下載器 (支援 iPhone/Android)
// @version      1.5.3
// @description  Download images, videos, and GIFs from X/Twitter with one click. By default, files are saved using the User ID and Post ID, but filenames and date formats can be freely customized via the integrated settings menu. Supports ZIP archiving for bulk downloads on iPhone and Android. In addition to local history tracking, it optionally features online synchronization using X's bookmark feature.
// @description:en   Download images, videos, and GIFs from X/Twitter with one click. By default, files are saved using the User ID and Post ID, but filenames and date formats can be freely customized via the integrated settings menu. Supports ZIP archiving for bulk downloads on iPhone and Android. In addition to local history tracking, it optionally features online synchronization using X's bookmark feature.
// @description:ja   X/Twitterの画像、動画、GIFをワンクリックでダウンロードします。標準ではユーザーIDとポストIDで保存されますが、追加される設定画面からファイル名や日時フォーマットを自由に変更可能です。iPhoneやAndroid環境でもZIP集約により複数メディアを一括ダウンロードできます。ダウンロード履歴のローカル保存に加え、オプションでXのブックマーク機能を利用したオンライン同期にも対応しています。
// @description:zh-CN 一键下载 X/Twitter 的图片、视频和 GIF。默认以用户 ID 和帖子 ID 保存，可通过集成的设置页面自由自定义文件名和日期格式。支持在 iPhone 和 Android 上通过 ZIP 压缩一键批量下载媒体。除本地保存下载历史记录外，还支持选择利用 X 的书签功能实现跨设备在线同步。
// @description:zh-TW 一鍵下載 X/Twitter 的圖片、影片和 GIF。預設以使用者 ID 和貼文 ID 儲存，可透過整合的設定頁面自由自訂檔案名稱與日期格式。支援在 iPhone 和 Android 上透過 ZIP 壓縮一鍵批次下載媒體。除本機儲存下載歷史紀錄外，還支援選擇利用 X 的書籤功能實現跨裝置線上同步。
// @require      https://cdn.jsdelivr.net/npm/fflate@0.8.2/umd/index.min.js
// @require      https://cdn.jsdelivr.net/npm/dayjs@1.11.13/dayjs.min.js
// @require      https://cdn.jsdelivr.net/npm/dayjs@1.11.13/plugin/utc.js
// @author       livingfree2023
// @license      MIT
// @match        https://twitter.com/*
// @match        https://x.com/*
// @icon         https://www.google.com/s2/favicons?sz=64&domain=x.com
// @connect      twitter.com
// @connect      x.com
// @connect      api.x.com
// @connect      pbs.twimg.com
// @connect      video.twimg.com
// @connect      cdn.syndication.twimg.com
// @grant        GM_xmlhttpRequest
// @grant        GM_registerMenuCommand
// @grant        unsafeWindow
// @namespace    https://greasyfork.org/users/1441951
// @homepage     https://github.com/livingfree2023/one-click-x-download
// @downloadURL https://update.greasyfork.org/scripts/528890/XTwitter%20%E3%83%A1%E3%83%87%E3%82%A3%E3%82%A2%E4%B8%80%E6%8B%AC%E3%83%80%E3%82%A6%E3%83%B3%E3%83%AD%E3%83%BC%E3%83%80%E3%83%BC%EF%BC%88iPhoneAndroid%20%E5%AF%BE%E5%BF%9C%29.user.js
// @updateURL https://update.greasyfork.org/scripts/528890/XTwitter%20%E3%83%A1%E3%83%87%E3%82%A3%E3%82%A2%E4%B8%80%E6%8B%AC%E3%83%80%E3%82%A6%E3%83%B3%E3%83%AD%E3%83%BC%E3%83%80%E3%83%BC%EF%BC%88iPhoneAndroid%20%E5%AF%BE%E5%BF%9C%29.meta.js
// ==/UserScript==
/*jshint esversion: 11 */

dayjs.extend(dayjs_plugin_utc);

(function () {
    "use strict";

    localStorage.removeItem('twitterInternalApiInfo');
    localStorage.removeItem('twitterApiInfoLastUpdateDate');

    let enableDownloadHistorySync = localStorage.getItem('twdl_enableSync') === 'true';

    let filenameFormat = (localStorage.getItem('twdl_filenameFormat') || '{userId}-{postId}-{mediaType}{index}').replace(/\.?{ext}$/, '');

    let postTimeFormat = localStorage.getItem('twdl_postTimeFormat') || 'YYYYMMDD_HHmmss';

    let downloadMode = localStorage.getItem('twdl_downloadMode') || 'blob';

    const sanitizeFilenamePart = (value, fallback = 'unknown') => {
        if (value === null || value === undefined) return fallback;
        const cleaned = String(value)
            .replace(/[\\/:*?"<>|\u0000-\u001F]+/g, '_')
            .replace(/\s+/g, ' ')
            .trim();
        return cleaned || fallback;
    };

    const decodeSnowflakeTimestamp = (postId) => {
        try {
            const idBig = BigInt(postId);
            if (idBig > 300000000000000n) {
                return Number((idBig >> 22n) + 1288834974657n);
            }
        } catch (_) {
            // Non-numeric or legacy pre-Snowflake ID
        }
        return null;
    };

    const resolvePostTimestamp = (postTime, postId) => {
        if (postTime !== null && postTime !== undefined && postTime !== '' && postTime !== 'unknown') {
            const parsed = dayjs(postTime);
            if (parsed.isValid()) return parsed;
        }
        const snowflakeMs = decodeSnowflakeTimestamp(postId);
        if (snowflakeMs !== null) {
            const parsed = dayjs(snowflakeMs);
            if (parsed.isValid()) return parsed;
        }
        return dayjs();
    };

    const generateFilename = (filenameElements, mediaTypeLabel, index, ext) => {
        const { userId, userName, postId, postTime } = filenameElements;

        const formattedPostTime = resolvePostTimestamp(postTime, postId).format(postTimeFormat);

        const baseName = filenameFormat
            .replace(/{userId}/g, sanitizeFilenamePart(userId))
            .replace(/{userName}/g, sanitizeFilenamePart(userName))
            .replace(/{postId}/g, sanitizeFilenamePart(postId))
            .replace(/{postTime}/g, sanitizeFilenamePart(formattedPostTime))
            .replace(/{mediaType}/g, sanitizeFilenamePart(mediaTypeLabel, 'media'))
            .replace(/{index}/g, index === '' || index === null || index === undefined ? '' : String(index));

        return `${sanitizeFilenamePart(baseName, `${postId || 'media'}`)}.${ext}`;
    };

    const gmFetch = (infoOrUrl, options = {}) =>
        new Promise((resolve, reject) => {
            const info = typeof infoOrUrl === 'string' ? { url: infoOrUrl } : { ...infoOrUrl };

            info.method = options.method || info.method || 'GET';
            info.headers = options.headers || info.headers || {};
            if (options.body) info.data = options.body;
            info.responseType = options.responseType;
            if (options.anonymous !== undefined) info.anonymous = options.anonymous;

            info.onload = res => {
                resolve({
                    ok: res.status >= 200 && res.status < 300,
                    status: res.status,
                    response: res.response,
                    responseText: res.responseText,
                    json: () => {
                        if (res.response && typeof res.response === 'object' && !(res.response instanceof Blob)) {
                            return Promise.resolve(res.response);
                        }
                        const text = typeof res.responseText === 'string'
                            ? res.responseText
                            : (typeof res.response === 'string' ? res.response : JSON.stringify(res.response));
                        return Promise.resolve(JSON.parse(text));
                    },
                    text: () => Promise.resolve(
                        typeof res.responseText === 'string'
                            ? res.responseText
                            : (typeof res.response === 'string' ? res.response : JSON.stringify(res.response))
                    ),
                    blob: () => {
                        if (res.response instanceof Blob) {
                            return Promise.resolve(res.response);
                        }
                        return Promise.resolve(new Blob([res.response]));
                    }
                });
            };
            info.onerror = (error) => {
                console.error("GM_xmlhttpRequest error:", error);
                reject(new Error(`GM_xmlhttpRequest failed: status=${error.status}, statusText=${error.statusText || 'N/A'}`));
            };
            info.onabort = () => reject(new Error('GM_xmlhttpRequest aborted'));
            info.ontimeout = () => reject(new Error('GM_xmlhttpRequest timed out'));

            GM_xmlhttpRequest(info);
        });

    const DB_NAME = 'DownloadHistoryDB';
    const DB_VERSION = 1;
    const STORE_NAME = 'downloadedPosts';

    let dbPromise = null;
    let downloadedPostsCache = new Set();

    const openDB = () => {
        if (dbPromise) return dbPromise;
        dbPromise = new Promise((resolve, reject) => {
            if (typeof indexedDB === 'undefined') {
                reject(new Error('IndexedDB unavailable'));
                return;
            }
            const request = indexedDB.open(DB_NAME, DB_VERSION);
            request.onupgradeneeded = function () {
                const db = request.result;
                if (!db.objectStoreNames.contains(STORE_NAME)) {
                    db.createObjectStore(STORE_NAME, { keyPath: 'postId' });
                }
            };
            request.onsuccess = function () {
                resolve(request.result);
            };
            request.onerror = function () {
                reject(request.error);
            };
        });
        return dbPromise;
    };

    const getDownloadedPostIdsIndexedDB = () => {
        return openDB().then(db => {
            return new Promise((resolve, reject) => {
                const transaction = db.transaction(STORE_NAME, 'readonly');
                const store = transaction.objectStore(STORE_NAME);
                const request = store.getAllKeys();
                request.onsuccess = function () {
                    resolve(request.result);
                };
                request.onerror = function () {
                    reject(request.error);
                };
            });
        });
    };

    const markPostAsDownloadedIndexedDB = (postId) => {
        downloadedPostsCache.add(postId);
        return openDB().then(db => {
            return new Promise((resolve, reject) => {
                const transaction = db.transaction(STORE_NAME, 'readwrite');
                const store = transaction.objectStore(STORE_NAME);
                const request = store.put({ postId: postId });
                request.onsuccess = function () {
                    resolve();
                };
                request.onerror = function () {
                    reject(request.error);
                };
            });
        }).catch(err => console.warn("[TMD] IndexedDB write skipped:", err));
    };

    const loadDownloadedPostsCache = () => {
        getDownloadedPostIdsIndexedDB()
            .then(ids => {
                downloadedPostsCache = new Set(ids);
            })
            .catch(err => console.warn("[TMD] IndexedDB load skipped:", err));
    };

    loadDownloadedPostsCache();

    const isMobile = /android|iphone|ipad|mobile/.test(navigator.userAgent.toLowerCase());
    const isAppleMobile = /iphone|ipad/.test(navigator.userAgent.toLowerCase());
    const userAgent = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/135.0.0.0 Safari/537.36';

    const getCookie = (name) => {
        const cookies = {};
        if (!document.cookie) return name ? undefined : cookies;
        for (const rawPart of document.cookie.split(';')) {
            const eqIdx = rawPart.indexOf('=');
            if (eqIdx === -1) continue;
            const k = rawPart.slice(0, eqIdx).trim();
            const v = rawPart.slice(eqIdx + 1).trim();
            try {
                cookies[decodeURIComponent(k)] = decodeURIComponent(v);
            } catch (_) {
                cookies[k] = v;
            }
        }
        return name ? cookies[name] : cookies;
    };

    const createApiHeaders = () => {
        const GUEST_AUTHORIZATION = "Bearer AAAAAAAAAAAAAAAAAAAAANRILgAAAAAAnNwIzUejRCOuH5E6I8xnZz4puTs%3D1Zv7ttfk8LF81IUq16cHjhLTvJu4FA33AGWWjCpTnA";

        const headers = {
            'authorization': GUEST_AUTHORIZATION,
            'x-twitter-client-language': getCurrentLanguage() || 'en',
            'x-twitter-active-user': 'yes',
            'content-type': 'application/json'
        };

        const csrfToken = getCookie('ct0');
        if (csrfToken) {
            headers['x-csrf-token'] = csrfToken;
        }

        const guestToken = getCookie('gt');
        if (guestToken && !csrfToken) {
            headers['x-guest-token'] = guestToken;
        } else if (csrfToken) {
            headers['x-twitter-auth-type'] = 'OAuth2Session';
        }

        return headers;
    };

    const getCurrentLanguage = () => document.documentElement.lang || document.documentElement.getAttribute('data-app-language') || 'en';

    const toOrigImageUrl = (rawUrl, sizeName = 'orig') => {
        if (!rawUrl || typeof rawUrl !== 'string') return '';
        const match = rawUrl.match(/^https?:\/\/pbs\.twimg\.com\/media\/([A-Za-z0-9_-]+)(?:\.([a-zA-Z0-9]+))?(?::[a-zA-Z0-9]+)?(?:\?(.*))?$/i);
        if (!match) return rawUrl;
        const mediaId = match[1];
        let format = match[2] || '';
        const query = match[3] || '';
        if (!format && query) {
            const fmtMatch = query.match(/(?:^|&)format=([a-zA-Z0-9]+)/i);
            if (fmtMatch) format = fmtMatch[1];
        }
        if (!format) format = 'jpg';
        return `https://pbs.twimg.com/media/${mediaId}?format=${format.toLowerCase()}&name=${sizeName}`;
    };

    const toGifMp4Url = (rawUrl) => {
        if (!rawUrl || typeof rawUrl !== 'string') return '';
        if (rawUrl.startsWith('https://pbs.twimg.com/tweet_video_thumb/')) {
            const cleanPath = rawUrl.split('?')[0];
            const lastSeg = cleanPath.split('/').pop() || '';
            const gifId = lastSeg.replace(/\.[a-zA-Z0-9]+$/, '');
            if (gifId) return `https://video.twimg.com/tweet_video/${gifId}.mp4`;
        }
        return rawUrl;
    };

    const getMediaInfoFromUrl = (url) => {
        if (!url) return { ext: 'jpg', typeLabel: 'img' };
        if (url.includes('pbs.twimg.com/media/')) {
            const extMatch = url.match(/[?&]format=([a-zA-Z0-9]+)/i) || url.split('?')[0].match(/\.([a-zA-Z0-9]+)(?::[a-zA-Z0-9]+)?$/i);
            const ext = extMatch ? extMatch[1].toLowerCase() : 'jpg';
            return { ext: ext, typeLabel: 'img' };
        } else if (
            url.includes('video.twimg.com/ext_tw_video/') ||
            url.includes('video.twimg.com/tweet_video/') ||
            url.includes('video.twimg.com/amplify_video/')
        ) {
            let ext = 'mp4';
            if (!url.includes('video.twimg.com/tweet_video/')) {
                const pathMatch = url.split('?')[0].match(/\.([a-zA-Z0-9]+)$/);
                if (pathMatch) ext = pathMatch[1].toLowerCase();
            }
            const typeLabel = url.includes('tweet_video') ? 'gif' : 'video';
            return { ext: ext, typeLabel: typeLabel };
        }
        return { ext: 'jpg', typeLabel: 'img' };
    };

    // =========================================================================
    // Passive Relay / SSR & Network Media Cache (Supports x-web & responsive-web)
    // =========================================================================
    const MAX_TWEET_CACHE_SIZE = 1500;
    const tweetDataCache = new Map();
    const parsedScriptNodes = new WeakSet();

    const selectBestMp4Variant = (variants) => {
        if (!Array.isArray(variants)) return '';
        const mp4Variants = variants.filter(v => v && v.content_type === 'video/mp4' && typeof v.url === 'string' && v.url);
        if (mp4Variants.length === 0) return '';
        mp4Variants.sort((a, b) => (b.bitrate ?? 0) - (a.bitrate ?? 0));
        return mp4Variants[0].url;
    };

    const extractStructuredMediaList = (mediaEntities) => {
        const imageURLs = [];
        const gifURLs = [];
        const videoURLs = [];
        const orderedURLs = [];
        const seen = new Set();

        const pushUnique = (targetArr, url) => {
            if (!url || seen.has(url)) return;
            seen.add(url);
            targetArr.push(url);
            orderedURLs.push(url);
        };

        if (!Array.isArray(mediaEntities)) {
            return { imageURLs, gifURLs, videoURLs, orderedURLs };
        }

        for (const media of mediaEntities) {
            if (!media || typeof media !== 'object') continue;
            const type = media.type;
            if (type === 'photo') {
                const rawImg = media.media_url_https || media.media_url;
                if (rawImg && rawImg.includes('pbs.twimg.com/media/')) {
                    pushUnique(imageURLs, toOrigImageUrl(rawImg));
                }
            } else if (type === 'animated_gif') {
                const mp4 = selectBestMp4Variant(media.video_info?.variants) || toGifMp4Url(media.media_url_https || media.media_url);
                if (mp4) pushUnique(gifURLs, mp4);
            } else if (type === 'video') {
                const mp4 = selectBestMp4Variant(media.video_info?.variants);
                if (mp4) pushUnique(videoURLs, mp4);
            }
        }

        return { imageURLs, gifURLs, videoURLs, orderedURLs };
    };

    const extractCardMediaEntities = (card) => {
        if (!card || typeof card !== 'object') return [];
        if (card.media_entities && typeof card.media_entities === 'object') {
            return Object.values(card.media_entities);
        }
        const bindingValues = card.legacy?.binding_values || card.binding_values;
        if (Array.isArray(bindingValues)) {
            const unifiedCardBinding = bindingValues.find(bv => bv && bv.key === 'unified_card');
            const rawJson = unifiedCardBinding?.value?.string_value;
            if (typeof rawJson === 'string') {
                try {
                    const unifiedCard = JSON.parse(rawJson);
                    if (unifiedCard?.media_entities && typeof unifiedCard.media_entities === 'object') {
                        return Object.values(unifiedCard.media_entities);
                    }
                } catch (_) {
                    // Ignore malformed unified_card JSON
                }
            }
        }
        return [];
    };

    const upsertTweetCacheEntry = (postId, entry) => {
        if (!postId || !/^\d+$/.test(String(postId))) return;
        const key = String(postId);
        const prev = tweetDataCache.get(key) || {
            postId: key,
            userId: '',
            userName: '',
            postTimeMs: null,
            bookmarked: undefined,
            imageURLs: [],
            gifURLs: [],
            videoURLs: [],
            orderedURLs: []
        };

        const hasNewMedia = entry.orderedURLs && entry.orderedURLs.length > 0;
        const merged = {
            postId: key,
            userId: entry.userId || prev.userId,
            userName: entry.userName || prev.userName,
            postTimeMs: entry.postTimeMs ?? prev.postTimeMs,
            bookmarked: entry.bookmarked !== undefined ? entry.bookmarked : prev.bookmarked,
            imageURLs: hasNewMedia ? entry.imageURLs : prev.imageURLs,
            gifURLs: hasNewMedia ? entry.gifURLs : prev.gifURLs,
            videoURLs: hasNewMedia ? entry.videoURLs : prev.videoURLs,
            orderedURLs: hasNewMedia ? entry.orderedURLs : prev.orderedURLs
        };

        tweetDataCache.delete(key);
        tweetDataCache.set(key, merged);
        if (tweetDataCache.size > MAX_TWEET_CACHE_SIZE) {
            const oldestKey = tweetDataCache.keys().next().value;
            if (oldestKey !== undefined) tweetDataCache.delete(oldestKey);
        }
    };

    const indexTweetNode = (tweetObj, fallbackRestId = '') => {
        if (!tweetObj || typeof tweetObj !== 'object') return;
        const unwrapped = tweetObj.tweet || tweetObj.withVisibility?.tweet || tweetObj;
        const restId = String(unwrapped.rest_id || unwrapped.id_str || tweetObj.rest_id || fallbackRestId || '');
        if (!/^\d+$/.test(restId)) return;

        const userCore = unwrapped.core?.user_results?.result;
        const userObj = userCore?.user || userCore;
        const userId = userObj?.core?.screen_name || userObj?.legacy?.screen_name || unwrapped.user?.screen_name || '';
        const userName = userObj?.core?.name || userObj?.legacy?.name || unwrapped.user?.name || '';

        let postTimeMs = null;
        if (typeof unwrapped.details?.created_at_ms === 'number') {
            postTimeMs = unwrapped.details.created_at_ms;
        } else if (typeof unwrapped.legacy?.created_at === 'string') {
            const t = Date.parse(unwrapped.legacy.created_at);
            if (!Number.isNaN(t)) postTimeMs = t;
        } else if (typeof unwrapped.created_at === 'string') {
            const t = Date.parse(unwrapped.created_at);
            if (!Number.isNaN(t)) postTimeMs = t;
        }

        const bookmarked = unwrapped.perspective?.bookmarked ?? unwrapped.legacy?.bookmarked;

        let rawEntities =
            unwrapped.media_entities2 ||
            unwrapped.media_entities ||
            unwrapped.extended_entities?.media ||
            unwrapped.legacy?.extended_entities?.media ||
            unwrapped.mediaDetails ||
            null;

        if ((!Array.isArray(rawEntities) || rawEntities.length === 0) && (unwrapped.card || unwrapped.legacy?.card)) {
            rawEntities = extractCardMediaEntities(unwrapped.card || unwrapped.legacy?.card);
        }

        const media = extractStructuredMediaList(rawEntities);

        if (userId || userName || postTimeMs !== null || bookmarked !== undefined || media.orderedURLs.length > 0) {
            upsertTweetCacheEntry(restId, {
                userId,
                userName,
                postTimeMs,
                bookmarked,
                ...media
            });
        }
    };

    const indexTweetGraph = (root) => {
        if (!root || typeof root !== 'object') return;
        const visited = new WeakSet();

        const walk = (node, depth, parentRestId) => {
            if (!node || typeof node !== 'object' || depth > 35) return;
            if (visited.has(node)) return;
            visited.add(node);

            if (Array.isArray(node)) {
                for (let i = 0; i < node.length; i++) {
                    walk(node[i], depth + 1, parentRestId);
                }
                return;
            }

            const ownRestId = (typeof node.rest_id === 'string' && /^\d+$/.test(node.rest_id))
                ? node.rest_id
                : ((typeof node.id_str === 'string' && /^\d+$/.test(node.id_str)) ? node.id_str : '');

            const looksLikeTweet =
                node.__typename === 'Tweet' ||
                node.__typename === 'TweetWithVisibilityResults' ||
                Array.isArray(node.media_entities2) ||
                Array.isArray(node.mediaDetails) ||
                Boolean(node.extended_entities?.media) ||
                Boolean(node.legacy?.extended_entities?.media) ||
                Boolean(node.details?.created_at_ms);

            if (looksLikeTweet && (ownRestId || parentRestId)) {
                indexTweetNode(node, ownRestId || parentRestId);
            }

            const nextParentRestId = (node.__typename === 'TweetResults' && ownRestId) ? ownRestId : '';
            for (const key of Object.keys(node)) {
                const child = node[key];
                if (child && typeof child === 'object') {
                    walk(child, depth + 1, nextParentRestId);
                }
            }
        };

        walk(root, 0, '');
    };

    const parseRelayPayloadsFromText = (text) => {
        if (!text || typeof text !== 'string') return;
        if (text[0] === '{' || text[0] === '[') {
            try {
                indexTweetGraph(JSON.parse(text));
                return;
            } catch (_) {
                // Fall through to embedded SSR payload extraction
            }
        }

        if (!text.includes('rest_id') && !text.includes('media_entities') && !text.includes('extended_entities')) {
            return;
        }

        const valueRegex = /value:("(?:\\.|[^"\\])*")/g;
        let match;
        while ((match = valueRegex.exec(text)) !== null) {
            try {
                const decoded = JSON.parse(match[1]);
                if (typeof decoded === 'string' && (decoded.startsWith('{') || decoded.startsWith('['))) {
                    indexTweetGraph(JSON.parse(decoded));
                }
            } catch (_) {
                // Skip non-JSON value entries
            }
        }
    };

    const scanSsrScriptsInDocument = (doc = document) => {
        if (!doc || !doc.scripts) return;
        for (const script of Array.from(doc.scripts)) {
            if (parsedScriptNodes.has(script)) continue;
            parsedScriptNodes.add(script);
            const content = script.textContent;
            if (content && content.length > 40) {
                parseRelayPayloadsFromText(content);
            }
        }
    };

    const installPassiveNetworkHooks = () => {
        const pageWin = (typeof unsafeWindow !== 'undefined' && unsafeWindow) ? unsafeWindow : window;
        if (!pageWin || pageWin.__twdlNetworkHookInstalled) return;
        pageWin.__twdlNetworkHookInstalled = true;

        const isRelevantApiUrl = (urlStr) => {
            if (!urlStr || typeof urlStr !== 'string') return false;
            return (
                urlStr.includes('/graphql/') ||
                urlStr.includes('/i/api/graphql') ||
                urlStr.includes('/i/api/2/') ||
                urlStr.includes('/1.1/statuses/') ||
                urlStr.includes('tweet-result')
            );
        };

        if (typeof pageWin.fetch === 'function') {
            const origFetch = pageWin.fetch;
            pageWin.fetch = async function (...args) {
                const response = await origFetch.apply(this, args);
                try {
                    const req = args[0];
                    const reqUrl = typeof req === 'string' ? req : (req?.url || '');
                    if (response && response.ok && isRelevantApiUrl(reqUrl)) {
                        const cloned = response.clone();
                        cloned.text().then(txt => {
                            parseRelayPayloadsFromText(txt);
                        }).catch(() => {});
                    }
                } catch (_) {
                    // Never interfere with page fetch
                }
                return response;
            };
        }

        if (pageWin.XMLHttpRequest && pageWin.XMLHttpRequest.prototype) {
            const origOpen = pageWin.XMLHttpRequest.prototype.open;
            const origSend = pageWin.XMLHttpRequest.prototype.send;

            pageWin.XMLHttpRequest.prototype.open = function (method, url, ...rest) {
                this.__twdlUrl = typeof url === 'string' ? url : String(url || '');
                return origOpen.call(this, method, url, ...rest);
            };

            pageWin.XMLHttpRequest.prototype.send = function (...args) {
                if (isRelevantApiUrl(this.__twdlUrl)) {
                    this.addEventListener('load', function () {
                        try {
                            if (this.responseType === '' || this.responseType === 'text') {
                                parseRelayPayloadsFromText(this.responseText);
                            } else if (this.responseType === 'json' && this.response) {
                                indexTweetGraph(this.response);
                            }
                        } catch (_) {
                            // Never interfere with page XHR
                        }
                    }, { once: true });
                }
                return origSend.apply(this, args);
            };
        }
    };

    installPassiveNetworkHooks();
    scanSsrScriptsInDocument();

    // =========================================================================
    // Active Fallback Fetchers (SSR Status HTML -> x-web/Legacy GraphQL -> Syndication)
    // =========================================================================
    const fetchTweetMediaViaSsrPage = async (userId, postId) => {
        const pathUser = userId && userId !== 'i' ? encodeURIComponent(userId) : 'i';
        const statusUrl = `${window.location.origin}/${pathUser}/status/${encodeURIComponent(postId)}`;
        const res = await window.fetch(statusUrl, {
            method: 'GET',
            credentials: 'include',
            headers: { 'Accept': 'text/html,application/xhtml+xml' }
        });
        if (!res.ok) throw new Error(`SSR status fetch failed: ${res.status}`);
        const html = await res.text();
        parseRelayPayloadsFromText(html);
        return tweetDataCache.get(String(postId)) || null;
    };

    const fetchTweetDetailWithGraphQL = async (postId) => {
        // Attempt 1: x-web Relay persisted query (TweetResultByRestId)
        const XWEB_QUERY_ID = "fbhB-2p6xR0uwTWvgxqgXQ";
        const isLoggedIn = Boolean(getCookie('ct0') && (getCookie('twid') || !getCookie('gt')));
        const xwebVars = {
            "__relay_internal__pv__composerv2enabledrelayprovider": false,
            "__relay_internal__pv__replydownvoteenabledrelayprovider": false,
            "__relay_internal__pv__xclientsfeaturesappviewerisloggedinrelayprovider": isLoggedIn,
            "__relay_internal__pv__xclientsfeaturestranslationgroktranslatedpostenabledrelayprovider": true,
            "__relay_internal__pv__xclientsfeaturestranslationnoteautotranslationenabledrelayprovider": true,
            "__relay_internal__pv__xclientsfeaturestweetcomponentsgrokanalyzepostrelayprovider": true,
            "__relay_internal__pv__xclientsfeaturestweetcomponentsmediavideochaptersfetchenabledrelayprovider": false,
            "__relay_internal__pv__xclientsfeaturestweetcomponentspostctapostctafetchenabledrelayprovider": true,
            "__relay_internal__pv__xclientsfeaturestweetliveeventpostcontextliveeventpostcontextenabledrelayprovider": true,
            "__relay_internal__pv__xclientsfeaturestweetsportspostcontextenabledrelayprovider": true,
            "restId": String(postId),
            "withFocalTweet": true
        };

        const headers = createApiHeaders();

        try {
            const xwebUrl = `${window.location.origin}/i/api/graphql/${XWEB_QUERY_ID}/TweetResultByRestId?variables=${encodeURIComponent(JSON.stringify(xwebVars))}`;
            const res = await gmFetch(xwebUrl, { headers });
            if (res.ok) {
                const json = await res.json();
                indexTweetGraph(json);
                if (tweetDataCache.get(String(postId))?.orderedURLs?.length) {
                    return json;
                }
            }
        } catch (err) {
            console.warn("[TMD] x-web TweetResultByRestId probe failed:", err);
        }

        // Attempt 2: Legacy responsive-web TweetResultByRestId
        const LEGACY_QUERY_ID = "zAz9764BcLZOJ0JU2wrd1A";
        const TWEET_DETAIL_FEATURES = {
            "creator_subscriptions_tweet_preview_api_enabled": true,
            "premium_content_api_read_enabled": false,
            "communities_web_enable_tweet_community_results_fetch": true,
            "c9s_tweet_anatomy_moderator_badge_enabled": true,
            "responsive_web_grok_analyze_button_fetch_trends_enabled": false,
            "responsive_web_grok_analyze_post_followups_enabled": false,
            "responsive_web_jetfuel_frame": false,
            "responsive_web_grok_share_attachment_enabled": true,
            "articles_preview_enabled": true,
            "responsive_web_edit_tweet_api_enabled": true,
            "graphql_is_translatable_rweb_tweet_is_translatable_enabled": true,
            "view_counts_everywhere_api_enabled": true,
            "longform_notetweets_consumption_enabled": true,
            "responsive_web_twitter_article_tweet_consumption_enabled": true,
            "tweet_awards_web_tipping_enabled": false,
            "responsive_web_grok_show_grok_translated_post": false,
            "responsive_web_grok_analysis_button_from_backend": false,
            "creator_subscriptions_quote_tweet_preview_enabled": false,
            "freedom_of_speech_not_reach_fetch_enabled": true,
            "standardized_nudges_misinfo": true,
            "tweet_with_visibility_results_prefer_gql_limited_actions_policy_enabled": true,
            "longform_notetweets_rich_text_read_enabled": true,
            "longform_notetweets_inline_media_enabled": true,
            "profile_label_improvements_pcf_label_in_post_enabled": true,
            "rweb_tipjar_consumption_enabled": true,
            "verified_phone_label_enabled": false,
            "responsive_web_grok_image_annotation_enabled": true,
            "responsive_web_graphql_skip_user_profile_image_extensions_enabled": false,
            "responsive_web_graphql_timeline_navigation_enabled": true,
            "responsive_web_enhance_cards_enabled": false
        };
        const TWEET_DETAIL_FIELD_TOGGLES = {
            "withArticleRichContentState": true,
            "withArticlePlainText": false,
            "withGrokAnalyze": false,
            "withDisallowedReplyControls": false
        };
        const variables = {
            "tweetId": String(postId),
            "withCommunity": false,
            "includePromotedContent": false,
            "withVoice": false
        };

        const apiUrl = `https://x.com/i/api/graphql/${LEGACY_QUERY_ID}/TweetResultByRestId`;
        const url = `${apiUrl}?variables=${encodeURIComponent(JSON.stringify(variables))}&features=${encodeURIComponent(JSON.stringify(TWEET_DETAIL_FEATURES))}&fieldToggles=${encodeURIComponent(JSON.stringify(TWEET_DETAIL_FIELD_TOGGLES))}`;

        const res = await gmFetch(url, { headers });
        if (!res.ok) throw new Error(`TweetResultByRestId failed: ${res.status}`);

        const json = await res.json();
        indexTweetGraph(json);
        return json;
    };

    const computeSyndicationToken = (postId) => {
        return ((Number(postId) / 1e15) * Math.PI).toString(36).replace(/(0+|\.)/g, '') || '42';
    };

    const fetchTweetMediaViaSyndication = async (postId) => {
        const token = computeSyndicationToken(postId);
        const url = `https://cdn.syndication.twimg.com/tweet-result?id=${encodeURIComponent(postId)}&token=${encodeURIComponent(token)}`;
        const res = await gmFetch(url, {
            headers: { 'Accept': 'application/json' },
            anonymous: true
        });
        if (!res.ok) throw new Error(`Syndication tweet-result failed: ${res.status}`);
        const json = await res.json();
        indexTweetGraph(json);
        return tweetDataCache.get(String(postId)) || null;
    };

    const resolveTweetData = async (userId, postId) => {
        const key = String(postId);
        scanSsrScriptsInDocument();

        let cached = tweetDataCache.get(key);
        if (cached && cached.orderedURLs.length > 0) {
            return cached;
        }

        // Tier 2: Same-origin x-web SSR status HTML fetch (supports logged-in protected/NSFW tweets without x-client-transaction-id)
        try {
            cached = await fetchTweetMediaViaSsrPage(userId, key);
            if (cached && cached.orderedURLs.length > 0) return cached;
        } catch (err) {
            console.warn("[TMD] SSR status fallback failed:", err);
        }

        // Tier 3: GraphQL API probe
        try {
            await fetchTweetDetailWithGraphQL(key);
            cached = tweetDataCache.get(key);
            if (cached && cached.orderedURLs.length > 0) return cached;
        } catch (err) {
            console.warn("[TMD] GraphQL fallback failed:", err);
        }

        // Tier 4: Syndication API fallback (public tweets)
        try {
            cached = await fetchTweetMediaViaSyndication(key);
            if (cached && cached.orderedURLs.length > 0) return cached;
        } catch (err) {
            console.warn("[TMD] Syndication fallback failed:", err);
        }

        return tweetDataCache.get(key) || null;
    };

    const fetchBookmarkSearchTimeline = async (userId, postTime, postId) => {
        const BOOKMARK_SEARCH_TIMELINE_QUERY_ID = "6u3VcFdASPZrP2wkuU3C3A";

        const BOOKMARK_SEARCH_FEATURES = {
            "rweb_video_screen_enabled": false,
            "payments_enabled": false,
            "profile_label_improvements_pcf_label_in_post_enabled": true,
            "rweb_tipjar_consumption_enabled": true,
            "verified_phone_label_enabled": false,
            "creator_subscriptions_tweet_preview_api_enabled": true,
            "responsive_web_graphql_timeline_navigation_enabled": true,
            "responsive_web_graphql_skip_user_profile_image_extensions_enabled": false,
            "premium_content_api_read_enabled": false,
            "communities_web_enable_tweet_community_results_fetch": true,
            "c9s_tweet_anatomy_moderator_badge_enabled": true,
            "responsive_web_grok_analyze_button_fetch_trends_enabled": false,
            "responsive_web_grok_analyze_post_followups_enabled": true,
            "responsive_web_jetfuel_frame": true,
            "responsive_web_grok_share_attachment_enabled": true,
            "articles_preview_enabled": true,
            "responsive_web_edit_tweet_api_enabled": true,
            "graphql_is_translatable_rweb_tweet_is_translatable_enabled": true,
            "view_counts_everywhere_api_enabled": true,
            "longform_notetweets_consumption_enabled": true,
            "responsive_web_twitter_article_tweet_consumption_enabled": true,
            "tweet_awards_web_tipping_enabled": false,
            "responsive_web_grok_show_grok_translated_post": false,
            "responsive_web_grok_analysis_button_from_backend": false,
            "creator_subscriptions_quote_tweet_preview_enabled": false,
            "freedom_of_speech_not_reach_fetch_enabled": true,
            "standardized_nudges_misinfo": true,
            "tweet_with_visibility_results_prefer_gql_limited_actions_policy_enabled": true,
            "longform_notetweets_rich_text_read_enabled": true,
            "longform_notetweets_inline_media_enabled": true,
            "responsive_web_grok_image_annotation_enabled": true,
            "responsive_web_grok_community_note_auto_translation_is_enabled": false,
            "responsive_web_enhance_cards_enabled": false
        };

        const resolvedTime = resolvePostTimestamp(postTime, postId).utc();
        const formattedSinceTime = resolvedTime.format('YYYY-MM-DD_HH:mm:ss_UTC');
        const formattedUntilTime = resolvedTime.add(1, 'second').format('YYYY-MM-DD_HH:mm:ss_UTC');
        const rawQuery = `from:${userId} since:${formattedSinceTime} until:${formattedUntilTime}`;
        const variables = { "rawQuery": rawQuery, "count": 20 };

        const apiUrl = `https://x.com/i/api/graphql/${BOOKMARK_SEARCH_TIMELINE_QUERY_ID}/BookmarkSearchTimeline`;
        const url = `${apiUrl}?variables=${encodeURIComponent(JSON.stringify(variables))}&features=${encodeURIComponent(JSON.stringify(BOOKMARK_SEARCH_FEATURES))}`;

        const headers = createApiHeaders();
        const res = await gmFetch(url, { headers });
        if (!res.ok) throw new Error(`BookmarkSearchTimeline failed: ${res.status}`);

        return res.json();
    };

    // =========================================================================
    // Styling (Supports x-web [data-theme="dark"] & legacy responsive-web)
    // =========================================================================
    const twdlcss = `
    span[id^="ezoic-pub-ad-placeholder-"], .ez-sidebar-wall, span[data-ez-ph-id], .ez-sidebar-wall-ad, .ez-sidebar-wall {display:none !important}
    .tmd-down {margin-left: 2px !important; order: 99; transform: rotate(0deg) scale(1) translate3d(0px, 0px, 0px); cursor: pointer;}
    .tmd-down:not(.x-engagement-button) {justify-content: inherit; display: inline-grid;}
    .tmd-down:not(.x-engagement-button):hover > div > div > div > div {color: rgba(29, 161, 242, 1.0);}
    .tmd-down:not(.x-engagement-button):hover > div > div > div > div > div {background-color: rgba(29, 161, 242, 0.1);}
    .tmd-down:not(.x-engagement-button):active > div > div > div > div > div {background-color: rgba(29, 161, 242, 0.2);}
    .tmd-down:not(.x-engagement-button):hover div:first-child:not(:last-child) {background-color: rgba(29, 161, 242, 0.1);}
    .tmd-down:not(.x-engagement-button):active div:first-child:not(:last-child) {background-color: rgba(29, 161, 242, 0.2);}
    .tmd-down:hover svg {color: rgba(29, 161, 242, 1.0);}
    .tmd-down g {display: none;}
    .tmd-down.download g.download, .tmd-down.loading g.loading, .tmd-down.failed g.failed, .tmd-down.completed g.completed {display: unset;}
    .tmd-down.loading svg g.loading {animation: spin 1s linear infinite !important; transform-box: fill-box; transform-origin: center;}
    @keyframes spin {0% {transform: rotate(0deg);} 100% {transform: rotate(360deg);}}
    .tweet-detail-action-item {width: 20% !important;}

    /* 設定モーダル用CSS (ライトモード/デフォルト) */
    #twdl-settings-modal { position: fixed; top: 0; left: 0; width: 100vw; height: 100vh; background: rgba(0,0,0,0.5); z-index: 99999; display: flex; justify-content: center; align-items: center; }
    #twdl-settings-content { background: #ffffff; color: #0f1419; border-radius: 16px; padding: 24px; width: 90%; max-width: 480px; box-shadow: 0 0 15px rgba(0,0,0,0.2); font-family: TwitterChirp, -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Helvetica, Arial, sans-serif; }
    .twdl-modal-header { font-size: 20px; font-weight: bold; margin-bottom: 20px; display: flex; justify-content: space-between; align-items: center; }
    .twdl-close-btn { cursor: pointer; font-size: 24px; padding: 5px; line-height: 1; border-radius: 50%; width: 32px; height: 32px; display: flex; justify-content: center; align-items: center; }
    .twdl-close-btn:hover { background: rgba(15, 20, 25, 0.1); }
    .twdl-input-field { width: 100%; padding: 10px; border: 1px solid #cfd9de; border-radius: 4px; box-sizing: border-box; background: transparent; color: inherit; margin-top: 8px; font-size: 15px; font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, "Liberation Mono", "Courier New", monospace !important; }

    /* X (x-web data-theme & legacy color-scheme) ダークモードUI */
    html[data-theme="dark"] #twdl-settings-content,
    html[style*="color-scheme: dark"] #twdl-settings-content { background: rgb(22, 24, 28); color: #e7e9ea; }
    html[data-theme="dark"] .twdl-close-btn:hover,
    html[style*="color-scheme: dark"] .twdl-close-btn:hover { background: rgba(255, 255, 255, 0.1); }
    html[data-theme="dark"] .twdl-input-field,
    html[style*="color-scheme: dark"] .twdl-input-field { border-color: #38444d; color: #e7e9ea; }

    @media (prefers-color-scheme: dark) {
        html:not([data-theme="light"]):not([style*="color-scheme: light"]) #twdl-settings-content { background: rgb(22, 24, 28); color: #e7e9ea; }
        html:not([data-theme="light"]):not([style*="color-scheme: light"]) .twdl-close-btn:hover { background: rgba(255, 255, 255, 0.1); }
        html:not([data-theme="light"]):not([style*="color-scheme: light"]) .twdl-input-field { border-color: #38444d; color: #e7e9ea; }
    }

    /* 設定メニューのホバーエフェクト */
    a[data-testid="twdlSettingsLink"] { transition: background-color 0.2s; }
    html[data-theme="light"] a[data-testid="twdlSettingsLink"]:hover,
    html[style*="color-scheme: light"] a[data-testid="twdlSettingsLink"]:hover { background-color: rgb(247, 249, 249) !important; }
    html[data-theme="dark"] a[data-testid="twdlSettingsLink"]:hover,
    html[style*="color-scheme: dark"] a[data-testid="twdlSettingsLink"]:hover { background-color: rgb(22, 24, 28) !important; }
    `;

    const injectStyles = () => {
        if (document.getElementById('twdlcss')) return;
        const newStyle = document.createElement('style');
        newStyle.id = 'twdlcss';
        newStyle.textContent = twdlcss;
        (document.head || document.documentElement).appendChild(newStyle);
    };
    injectStyles();

    const openSettingsModal = () => {
        if (document.getElementById('twdl-settings-modal')) return;

        const modal = document.createElement('div');
        modal.id = 'twdl-settings-modal';

        const lang = getCurrentLanguage();
        const titleText = lang === 'ja' ? 'メディアダウンローダー設定' : 'Media Downloader Settings';

        modal.innerHTML = `
            <div id="twdl-settings-content">
                <div class="twdl-modal-header">
                    <span>${titleText}</span>
                    <div class="twdl-close-btn">&times;</div>
                </div>

                <div style="margin-bottom: 20px;">
                    <label style="display: flex; align-items: center; cursor: pointer; font-size: 15px;">
                        <input type="checkbox" id="twdl-sync-checkbox" ${enableDownloadHistorySync ? 'checked' : ''} style="margin: 0 12px 0 0; width: 18px; height: 18px;">
                        <span>${lang === 'ja' ? 'ブックマークを利用した履歴の同期を有効にする' : 'Enable online history sync using bookmarks'}</span>
                    </label>
                </div>

                <div style="margin-bottom: 20px;">
                    <label style="display: flex; align-items: center; cursor: pointer; font-size: 15px;">
                        <input type="checkbox" id="twdl-downloadmode-checkbox" ${downloadMode === 'dataurl' ? 'checked' : ''} style="margin: 0 12px 0 0; width: 18px; height: 18px;">
                        <span>${lang === 'ja' ? 'iOSでData URL形式のダウンロードを強制する（旧仕様）' : 'Force Data URL download on iOS (Legacy)'}</span>
                    </label>
                </div>

                <div style="margin-bottom: 20px;">
                    <label style="font-size: 15px; font-weight: bold;">
                        ${lang === 'ja' ? '日時のフォーマット (dayjs形式)' : 'Date/Time Format (dayjs)'}
                    </label>
                    <input type="text" id="twdl-posttime-input" class="twdl-input-field" value="">
                    <div style="font-size: 12px; color: #536471; margin-top: 6px; line-height: 1.4;">
                        ${lang === 'ja' ? '例: YYYYMMDD_HHmmss' : 'Ex: YYYYMMDD_HHmmss'}
                    </div>
                </div>

                <div style="margin-bottom: 24px;">
                    <label style="font-size: 15px; font-weight: bold;">
                        ${lang === 'ja' ? 'ファイル名のフォーマット' : 'Filename Format'}
                    </label>
                    <div style="display: flex; align-items: center; margin-top: 8px;">
                        <input type="text" id="twdl-filename-input" class="twdl-input-field" style="margin-top: 0; flex: 1;" value="">
                        <span style="margin-left: 8px; font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace !important; color: #536471;">.ext</span>
                    </div>
                    <div style="font-size: 12px; color: #536471; margin-top: 6px; line-height: 1.4;">
                        ${lang === 'ja' ? '変数: {userId}, {userName}, {postId}, {postTime}, {mediaType}, {index}' : 'Variables: {userId}, {userName}, {postId}, {postTime}, {mediaType}, {index}'}
                    </div>
                </div>

                <div style="display: flex; flex-direction: column; gap: 12px;">
                    <button id="twdl-export-btn" style="padding: 12px; background: #1DA1F2; color: white; border: none; border-radius: 9999px; font-size: 15px; font-weight: bold; cursor: pointer; transition: 0.2s; font-family: inherit;">
                        ${lang === 'ja' ? '履歴データをエクスポート' : 'Export History Data'}
                    </button>
                    <button id="twdl-import-btn" style="padding: 12px; background: transparent; border: 1px solid #1DA1F2; color: #1DA1F2; border-radius: 9999px; font-size: 15px; font-weight: bold; cursor: pointer; transition: 0.2s; font-family: inherit;">
                        ${lang === 'ja' ? '履歴データをインポート' : 'Import History Data'}
                    </button>
                    <input type="file" id="twdl-file-input" accept=".json" style="display: none;">
                </div>
            </div>
        `;

        modal.querySelector('#twdl-posttime-input').value = postTimeFormat;
        modal.querySelector('#twdl-filename-input').value = filenameFormat;

        document.body.appendChild(modal);

        modal.querySelector('.twdl-close-btn').addEventListener('click', () => modal.remove());
        modal.addEventListener('click', (e) => {
            if (e.target === modal) modal.remove();
        });

        modal.querySelector('#twdl-sync-checkbox').addEventListener('change', (e) => {
            enableDownloadHistorySync = e.target.checked;
            localStorage.setItem('twdl_enableSync', enableDownloadHistorySync);
        });

        modal.querySelector('#twdl-downloadmode-checkbox').addEventListener('change', (e) => {
            downloadMode = e.target.checked ? 'dataurl' : 'blob';
            localStorage.setItem('twdl_downloadMode', downloadMode);
        });

        modal.querySelector('#twdl-posttime-input').addEventListener('input', (e) => {
            postTimeFormat = e.target.value;
            localStorage.setItem('twdl_postTimeFormat', postTimeFormat);
        });

        modal.querySelector('#twdl-filename-input').addEventListener('input', (e) => {
            filenameFormat = e.target.value;
            localStorage.setItem('twdl_filenameFormat', filenameFormat);
        });

        modal.querySelector('#twdl-export-btn').addEventListener('click', async () => {
            try {
                const ids = await getDownloadedPostIdsIndexedDB();
                const blob = new Blob([JSON.stringify(ids)], { type: 'application/json' });
                const url = URL.createObjectURL(blob);
                const a = document.createElement('a');
                a.href = url;
                a.download = `twdl_history_${dayjs().format('YYYYMMDD_HHmmss')}.json`;
                document.body.appendChild(a);
                a.click();
                document.body.removeChild(a);
                URL.revokeObjectURL(url);
            } catch (err) {
                console.error("Export Error:", err);
                alert(lang === 'ja' ? 'エクスポートに失敗しました' : 'Export failed');
            }
        });

        const fileInput = modal.querySelector('#twdl-file-input');
        modal.querySelector('#twdl-import-btn').addEventListener('click', () => {
            fileInput.click();
        });

        fileInput.addEventListener('change', (e) => {
            const file = e.target.files[0];
            if (!file) return;

            const reader = new FileReader();
            reader.onload = async (event) => {
                try {
                    const importedIds = JSON.parse(event.target.result);
                    if (!Array.isArray(importedIds)) throw new Error("Invalid JSON format");

                    const db = await openDB();
                    const transaction = db.transaction(STORE_NAME, 'readwrite');
                    const store = transaction.objectStore(STORE_NAME);

                    let addedCount = 0;
                    importedIds.forEach(id => {
                        if (!downloadedPostsCache.has(id)) {
                            store.put({ postId: id });
                            downloadedPostsCache.add(id);
                            addedCount++;
                        }
                    });

                    transaction.oncomplete = () => {
                        alert(lang === 'ja' ? `インポート完了: 新たに ${addedCount} 件の履歴を追加しました` : `Import Complete: Added ${addedCount} new records`);
                        fileInput.value = '';
                    };
                } catch (err) {
                    console.error("Import Error:", err);
                    alert(lang === 'ja' ? 'インポート失敗: 正しいJSONファイルを選択してください' : 'Import Failed: Please select a valid JSON file');
                }
            };
            reader.readAsText(file);
        });
    };

    if (typeof GM_registerMenuCommand === 'function') {
        try {
            const menuLabel = getCurrentLanguage() === 'ja' ? '⚙️ メディアダウンローダー設定' : '⚙️ Media Downloader Settings';
            GM_registerMenuCommand(menuLabel, openSettingsModal);
        } catch (_) {
            // Ignore if script manager restricts menu commands
        }
    }

    const injectSettingsMenu = () => {
        if (!window.location.pathname.startsWith('/settings')) return;
        if (document.querySelector('a[data-testid="twdlSettingsLink"]')) return;

        const anchorCandidate =
            document.querySelector('a[data-testid="helpCenterLink"]') ||
            document.querySelector('main a[href="/settings/about"]') ||
            document.querySelector('a[href="/settings/about"]') ||
            document.querySelector('main a[href*="help.x.com"], main a[href*="help.twitter.com"]');

        if (!anchorCandidate) return;

        const settingsLink = anchorCandidate.cloneNode(true);
        settingsLink.setAttribute('data-testid', 'twdlSettingsLink');
        settingsLink.href = '#';
        settingsLink.removeAttribute('target');
        settingsLink.removeAttribute('rel');

        const labelText = getCurrentLanguage() === 'ja' ? 'メディアダウンローダー設定' : 'Media Downloader Settings';
        const textCandidates = Array.from(settingsLink.querySelectorAll('span, div'))
            .filter(el => el.children.length === 0 && el.textContent && el.textContent.trim().length > 0);
        if (textCandidates.length > 0) {
            textCandidates[0].textContent = labelText;
        } else {
            settingsLink.textContent = labelText;
        }

        const svgIcon = settingsLink.querySelector('svg');
        if (svgIcon) {
            svgIcon.setAttribute('viewBox', '0 0 24 24');
            svgIcon.innerHTML = `<g><path d="M19.14,12.94c0.04-0.3,0.06-0.61,0.06-0.94c0-0.32-0.02-0.64-0.06-0.94l2.03-1.58c0.18-0.14,0.23-0.41,0.12-0.61 l-1.92-3.32c-0.12-0.22-0.37-0.29-0.59-0.22l-2.39,0.96c-0.5-0.38-1.03-0.7-1.62-0.94L14.4,2.81c-0.04-0.24-0.24-0.41-0.48-0.41 h-3.84c-0.24,0-0.43,0.17-0.47,0.41L9.25,5.35C8.66,5.59,8.12,5.92,7.63,6.29L5.24,5.33c-0.22-0.08-0.47,0-0.59,0.22L2.73,8.87 C2.62,9.08,2.66,9.34,2.86,9.48l2.03,1.58C4.84,11.36,4.8,11.69,4.8,12s0.02,0.64,0.06,0.94l-2.03,1.58 c-0.18,0.14-0.23,0.41-0.12,0.61l1.92,3.32c0.12,0.22,0.37,0.29,0.59,0.22l2.39-0.96c0.5,0.38,1.03,0.7,1.62,0.94l0.36,2.54 c0.05,0.24,0.24,0.41,0.48,0.41h3.84c0.24,0,0.43-0.17,0.47-0.41l0.36-2.54c0.59-0.24,1.13-0.56,1.62-0.94l2.39,0.96 c0.22,0.08,0.47,0,0.59-0.22l1.92-3.32c0.12-0.22,0.07-0.49-0.12-0.61L19.14,12.94z M12,15.6c-1.93,0-3.5-1.57-3.5-3.5 s1.57-3.5,3.5-3.5s3.5,1.57,3.5,3.5S13.93,15.6,12,15.6z" fill="currentColor"></path></g>`;
        }

        settingsLink.addEventListener('click', (e) => {
            e.preventDefault();
            e.stopPropagation();
            openSettingsModal();
        });

        const listItemWrapper = anchorCandidate.closest('li') || anchorCandidate;
        if (listItemWrapper !== anchorCandidate) {
            const liClone = listItemWrapper.cloneNode(false);
            liClone.appendChild(settingsLink);
            listItemWrapper.parentElement?.insertBefore(liClone, listItemWrapper);
        } else if (anchorCandidate.getAttribute('data-testid') === 'helpCenterLink') {
            const wrapperDiv = document.createElement('div');
            wrapperDiv.className = 'css-175oi2r';
            wrapperDiv.setAttribute('data-testid', 'activeRoute');
            wrapperDiv.appendChild(settingsLink);
            anchorCandidate.parentElement?.insertBefore(wrapperDiv, anchorCandidate);
        } else {
            anchorCandidate.parentElement?.insertBefore(settingsLink, anchorCandidate);
        }
    };

    const getNoImageMessage = () => {
        const lang = getCurrentLanguage();
        return lang === 'ja' ? "このツイートには画像または動画がありません！" : "There is no image or video in this tweet!";
    };

    const getAlreadyBookmarkedMessage = () => {
        const lang = getCurrentLanguage();
        if (lang === 'ja') {
            return window.confirm('この投稿は既にダウンロードされています。\nダウンロードを続行しますか？');
        } else {
            return window.confirm('This post is already downloaded.\nDo you want to continue downloading?');
        }
    };

    const status = (btn, css) => {
        btn.classList.remove('download', 'loading', 'failed', 'completed');
        if (css) btn.classList.add(css);
    };

    // =========================================================================
    // DOM Scoping Helpers (x-web <article> + embedded-tweet isolation + legacy)
    // =========================================================================
    const QUOTED_TWEET_SELECTOR = '[data-slot="embedded-tweet-frame"], .embedded-tweet';

    const resolveTweetRoot = (container) => {
        if (!container) return null;
        if (container.tagName === 'ARTICLE') return container;
        const mainArticle = Array.from(container.querySelectorAll('article')).find(
            art => !art.closest(QUOTED_TWEET_SELECTOR)
        );
        return mainArticle || container;
    };

    const isInsideQuotedTweet = (el, container) => {
        const root = resolveTweetRoot(container);
        if (!el || !root) return false;

        if (root.tagName === 'ARTICLE') {
            const nearestArticle = el.closest('article');
            if (nearestArticle && nearestArticle !== root) return true;
        }

        const quotedFrame = el.closest(QUOTED_TWEET_SELECTOR);
        if (quotedFrame && root.contains(quotedFrame)) return true;

        // Legacy responsive-web quoted tweet wrapper
        if (root.getAttribute?.('data-testid') === 'tweet') {
            const legacyQuote = el.closest("div[tabindex='0'][role='link']");
            if (legacyQuote && root.contains(legacyQuote)) return true;
        }

        return false;
    };

    const findEngagementGroup = (container) => {
        const root = resolveTweetRoot(container);
        if (!root) return null;

        const groups = Array.from(root.querySelectorAll('div[role="group"], ul.tweet-actions, ul.tweet-detail-actions'))
            .filter(group => !isInsideQuotedTweet(group, root));

        // Prefer x-web engagement bar containing [data-engagement-action]
        const xwebGroup = groups.find(group =>
            group.querySelector('[data-engagement-action="share"], [data-engagement-action="reply"], [data-engagement-action="like"]')
        );
        if (xwebGroup) return xwebGroup;

        // Fallback to legacy responsive-web engagement bar (excluding media role="group")
        const nonMediaGroups = groups.filter(group => {
            const label = (group.getAttribute('aria-label') || '').toLowerCase();
            return label !== 'video' && label !== 'gif' && !group.hasAttribute('data-press-control');
        });
        return nonMediaGroups.pop() || null;
    };

    const parseStatusUrl = (rawHref) => {
        if (!rawHref) return null;
        let pathname = '';
        try {
            const u = new URL(rawHref, window.location.origin);
            if (!/(?:^|\.)(?:x|twitter)\.com$/i.test(u.hostname)) return null;
            pathname = u.pathname;
        } catch (_) {
            const m = String(rawHref).match(/^(?:https?:\/\/(?:twitter\.com|x\.com))?(\/[^?#]*)/i);
            if (!m) return null;
            pathname = m[1];
        }

        const match = pathname.match(/^\/([^/]+)\/status\/(\d+)(?:\/(photo|video)\/\d+)?\/?$/i);
        if (!match) return null;
        return {
            userId: match[1],
            postId: match[2],
            mediaSubType: match[3] || '',
            canonicalUrl: `https://x.com/${match[1]}/status/${match[2]}`
        };
    };

    const getMainTweetUrl = (container) => {
        const root = resolveTweetRoot(container);
        if (!root) return '';

        // 1. Legacy <time> permalink
        const timeLinks = Array.from(root.querySelectorAll('a[href*="/status/"] time'))
            .filter(t => !isInsideQuotedTweet(t, root));
        if (timeLinks.length > 0 && timeLinks[0].parentElement) {
            const parsed = parseStatusUrl(timeLinks[0].parentElement.getAttribute('href') || timeLinks[0].parentElement.href);
            if (parsed) return parsed.canonicalUrl;
        }

        // 2. x-web timestamp link (id$="-time") or exact status permalink (excluding /analytics, /quotes, etc.)
        const statusLinks = Array.from(root.querySelectorAll('a[href*="/status/"]'))
            .filter(a => !isInsideQuotedTweet(a, root));

        for (const a of statusLinks) {
            if (a.id && a.id.endsWith('-time')) {
                const parsed = parseStatusUrl(a.getAttribute('href') || a.href);
                if (parsed) return parsed.canonicalUrl;
            }
        }

        let mediaLinkFallback = '';
        for (const a of statusLinks) {
            const parsed = parseStatusUrl(a.getAttribute('href') || a.href);
            if (!parsed) continue;
            if (!parsed.mediaSubType && parsed.userId.toLowerCase() !== 'i') {
                return parsed.canonicalUrl;
            }
            if (!mediaLinkFallback) {
                mediaLinkFallback = parsed.canonicalUrl;
            }
        }
        if (mediaLinkFallback) return mediaLinkFallback;

        // 3. Focal post or lightbox modal fallback to window.location
        const locParsed = parseStatusUrl(window.location.href);
        if (locParsed) {
            return locParsed.canonicalUrl;
        }

        return '';
    };

    const extractDisplayNameFromDom = (root, userId) => {
        // 1. Legacy responsive-web User-Name container
        const legacyNameContainer = Array.from(root.querySelectorAll("div[data-testid='User-Name'] div[dir='ltr'] span"))
            .find(el => !isInsideQuotedTweet(el, root));
        if (legacyNameContainer) {
            let name = '';
            legacyNameContainer.querySelectorAll('*').forEach(el => {
                name += el.nodeName === 'IMG' ? (el.alt || '') : (el.nodeName === 'SPAN' ? el.textContent : '');
            });
            name = (name || legacyNameContainer.textContent || '').trim();
            if (name) return name;
        }

        // 2. x-web author block ([id$="-author"] or header link to /<userId>)
        const authorBlock = Array.from(root.querySelectorAll('[id$="-author"]'))
            .find(el => !isInsideQuotedTweet(el, root));
        const searchScope = authorBlock || root;

        const profileLinks = Array.from(searchScope.querySelectorAll('a[href]'))
            .filter(a => {
                if (isInsideQuotedTweet(a, root)) return false;
                const href = a.getAttribute('href') || '';
                return href.toLowerCase() === `/${userId.toLowerCase()}`;
            });

        for (const link of profileLinks) {
            if (link.querySelector('.x-avatar, img[src*="/profile_images/"]')) continue;
            const text = (link.textContent || '').trim();
            if (!text || text.startsWith('@')) continue;
            return text;
        }

        return '';
    };

    const getTweetFilenameElements = (url, container) => {
        const parsed = parseStatusUrl(url);
        if (!parsed) return null;

        const root = resolveTweetRoot(container);
        const cached = tweetDataCache.get(parsed.postId);

        const userId = (parsed.userId && parsed.userId.toLowerCase() !== 'i')
            ? parsed.userId
            : (cached?.userId || parsed.userId);

        const domTimeEl = root
            ? Array.from(root.querySelectorAll("a[href*='/status/'] time")).find(t => !isInsideQuotedTweet(t, root))
            : null;
        const domDatetime = domTimeEl?.getAttribute('datetime') || '';

        const postTime = cached?.postTimeMs ?? (domDatetime || decodeSnowflakeTimestamp(parsed.postId) || Date.now());
        const userName = cached?.userName || (root ? extractDisplayNameFromDom(root, userId) : '') || userId || 'unknown';

        return {
            userId: userId,
            userName: userName,
            postId: parsed.postId,
            postTime: postTime
        };
    };

    const isVideoOverlayElement = (el, root) => {
        const videoGroup = el.closest('[aria-label="Video"], [aria-label="GIF"], div[data-testid="videoPlayer"], div[data-testid="previewInterstitial"]');
        if (videoGroup && root.contains(videoGroup)) return true;
        const parentWithVideo = el.parentElement?.closest('div');
        if (parentWithVideo && root.contains(parentWithVideo) && parentWithVideo.querySelector('video')) {
            // Check if this img is inside the immediate video player wrapper
            const videoWrapper = Array.from(root.querySelectorAll('video')).some(v => v.parentElement?.contains(el));
            if (videoWrapper) return true;
        }
        return false;
    };

    const getValidMediaElements = (container, postId = '') => {
        const root = resolveTweetRoot(container);
        const validImages = [];
        const validVideos = [];
        const validGifs = [];
        if (!root) return { images: validImages, videos: validVideos, gifs: validGifs };

        const imgs = Array.from(root.querySelectorAll('img[src]'))
            .filter(img => !isInsideQuotedTweet(img, root));

        for (const img of imgs) {
            const src = img.src || '';
            if (src.startsWith('https://pbs.twimg.com/tweet_video_thumb/')) {
                validGifs.push(img);
            } else if (
                src.includes('/ext_tw_video_thumb/') ||
                src.includes('/amplify_tw_video_thumb/') ||
                src.includes('/amplify_video_thumb/')
            ) {
                validVideos.push(img);
            } else if (src.startsWith('https://pbs.twimg.com/media/')) {
                if (isVideoOverlayElement(img, root)) {
                    validVideos.push(img);
                } else {
                    validImages.push(img);
                }
            }
        }

        const videos = Array.from(root.querySelectorAll('video'))
            .filter(video => !isInsideQuotedTweet(video, root));

        for (const video of videos) {
            const src = video.src || video.currentSrc || '';
            const poster = video.poster || '';
            if (
                src.startsWith('https://video.twimg.com/tweet_video') ||
                poster.startsWith('https://pbs.twimg.com/tweet_video_thumb/') ||
                video.closest('[aria-label="GIF"]')
            ) {
                validGifs.push(video);
            } else {
                validVideos.push(video);
            }
        }

        // Media permalink & Relay cache fallback (handles sensitive-content blurs & data-saver placeholders)
        if (validImages.length === 0 && validVideos.length === 0 && validGifs.length === 0) {
            const mediaLinks = Array.from(root.querySelectorAll('a[href*="/status/"]'))
                .filter(a => !isInsideQuotedTweet(a, root));
            for (const a of mediaLinks) {
                const parsed = parseStatusUrl(a.getAttribute('href') || a.href);
                if (parsed?.mediaSubType === 'photo') validImages.push(a);
                else if (parsed?.mediaSubType === 'video') validVideos.push(a);
            }

            if (postId && validImages.length === 0 && validVideos.length === 0 && validGifs.length === 0) {
                const cached = tweetDataCache.get(String(postId));
                if (cached) {
                    cached.imageURLs.forEach(u => validImages.push({ src: u }));
                    cached.gifURLs.forEach(u => validGifs.push({ src: u }));
                    cached.videoURLs.forEach(u => validVideos.push({ src: u }));
                }
            }
        }

        return { images: validImages, videos: validVideos, gifs: validGifs };
    };

    const getMediaURLs = async (container, filenameElements) => {
        const postId = String(filenameElements.postId);
        scanSsrScriptsInDocument();

        const mediaElems = getValidMediaElements(container, postId);

        const domImageURLs = [];
        const seenImages = new Set();
        for (const img of mediaElems.images) {
            if (!img.src || !img.src.includes('pbs.twimg.com/media/')) continue;
            const origUrl = toOrigImageUrl(img.src);
            if (!seenImages.has(origUrl)) {
                seenImages.add(origUrl);
                domImageURLs.push(origUrl);
            }
        }

        const domGifURLs = [];
        const seenGifs = new Set();
        for (const gif of mediaElems.gifs) {
            const rawSrc = gif.src || gif.poster || '';
            const mp4Url = toGifMp4Url(rawSrc);
            if (mp4Url && mp4Url.includes('video.twimg.com/tweet_video/') && !seenGifs.has(mp4Url)) {
                seenGifs.add(mp4Url);
                domGifURLs.push(mp4Url);
            }
        }

        let cached = tweetDataCache.get(postId);
        const needsStructuredResolve =
            mediaElems.videos.length > 0 ||
            (mediaElems.gifs.length > 0 && domGifURLs.length < mediaElems.gifs.length) ||
            (domImageURLs.length === 0 && domGifURLs.length === 0);

        if (needsStructuredResolve && (!cached || cached.orderedURLs.length === 0)) {
            cached = await resolveTweetData(filenameElements.userId, postId);
        }

        if (cached && cached.orderedURLs.length > 0) {
            // Update filenameElements with richer Relay metadata if available
            if (cached.userName && (filenameElements.userName === 'unknown' || filenameElements.userName === filenameElements.userId)) {
                filenameElements.userName = cached.userName;
            }
            if (cached.postTimeMs) {
                filenameElements.postTime = cached.postTimeMs;
            }

            const imageURLs = cached.imageURLs.length >= domImageURLs.length ? cached.imageURLs : domImageURLs;
            const gifURLs = cached.gifURLs.length >= domGifURLs.length ? cached.gifURLs : domGifURLs;
            const videoURLs = cached.videoURLs;
            const orderedURLs = (
                imageURLs === cached.imageURLs &&
                gifURLs === cached.gifURLs
            ) ? cached.orderedURLs : [...imageURLs, ...gifURLs, ...videoURLs];

            return { imageURLs, gifURLs, videoURLs, orderedURLs };
        }

        const orderedURLs = [...domImageURLs, ...domGifURLs];
        return {
            imageURLs: domImageURLs,
            gifURLs: domGifURLs,
            videoURLs: [],
            orderedURLs
        };
    };

    // =========================================================================
    // Bookmark History Sync (Supports x-web aria-pressed & legacy data-testid)
    // =========================================================================
    const findBookmarkButton = (container) => {
        const btnGroup = findEngagementGroup(container);
        if (!btnGroup) return null;
        return (
            btnGroup.querySelector('[data-engagement-action="bookmark"] button, button[data-engagement-action="bookmark"]') ||
            btnGroup.querySelector('button[data-testid="bookmark"], button[data-testid="removeBookmark"]')
        );
    };

    const isBookmarkButtonActive = (bookmarkBtn) => {
        if (!bookmarkBtn) return false;
        if (bookmarkBtn.dataset?.testid === 'removeBookmark') return true;
        if (bookmarkBtn.getAttribute('aria-pressed') === 'true') return true;
        return false;
    };

    let bookmarkSearchApiDisabled = false;

    const checkBookmarkStatus = async (userId, postId, postTime, container) => {
        if (!enableDownloadHistorySync) return false;

        const bookmarkBtn = findBookmarkButton(container);
        if (bookmarkBtn) {
            if (isBookmarkButtonActive(bookmarkBtn)) return true;
            if (bookmarkBtn.hasAttribute('aria-pressed') || bookmarkBtn.dataset?.testid === 'bookmark') {
                return false;
            }
        }

        const cached = tweetDataCache.get(String(postId));
        if (typeof cached?.bookmarked === 'boolean') {
            return cached.bookmarked;
        }

        if (bookmarkSearchApiDisabled || !getCookie('ct0')) {
            return false;
        }

        try {
            const bookmarkData = await fetchBookmarkSearchTimeline(userId, postTime, postId);
            if (!bookmarkData?.data) return false;
            const instructions = bookmarkData.data.search_by_raw_query?.bookmarks_search_timeline?.timeline?.instructions;
            if (!Array.isArray(instructions)) return false;

            for (const instruction of instructions) {
                if (instruction.type === 'TimelineAddEntries' && Array.isArray(instruction.entries)) {
                    for (const entry of instruction.entries) {
                        if (entry.entryId === `tweet-${postId}`) {
                            return true;
                        }
                    }
                }
            }
            return false;
        } catch (error) {
            if (/\b(?:400|401|403|404)\b/.test(String(error?.message || ''))) {
                bookmarkSearchApiDisabled = true;
            }
            console.warn("[TMD] Online bookmark check unavailable:", error);
            return false;
        }
    };

    const clickBookmarkButton = (container) => {
        if (!enableDownloadHistorySync) return;
        const bookmarkButton = findBookmarkButton(container);
        if (bookmarkButton && !isBookmarkButtonActive(bookmarkButton)) {
            bookmarkButton.click();
        }
    };

    const waitForBookmarkStateChange = (container) => {
        return new Promise(resolve => {
            if (!enableDownloadHistorySync || !isAppleMobile) {
                resolve();
                return;
            }
            const bookmarkButton = findBookmarkButton(container);
            if (!bookmarkButton || isBookmarkButtonActive(bookmarkButton)) {
                resolve();
                return;
            }
            const observer = new MutationObserver(() => {
                if (isBookmarkButtonActive(bookmarkButton)) {
                    cleanup();
                    setTimeout(() => resolve(), 300);
                }
            });

            const timeoutId = setTimeout(() => {
                console.warn("[TMD] waitForBookmarkStateChange: Timeout waiting for bookmark state change.");
                cleanup();
                resolve();
            }, 6000);

            const cleanup = () => {
                observer.disconnect();
                clearTimeout(timeoutId);
            };

            observer.observe(bookmarkButton, {
                attributes: true,
                attributeFilter: ['data-testid', 'aria-pressed']
            });
        });
    };

    // =========================================================================
    // Download & ZIP Packaging (Desktop, Android & iOS Safari)
    // =========================================================================
    const blobToDataURL = (blob) => {
        return new Promise((resolve, reject) => {
            const reader = new FileReader();
            reader.onload = () => resolve(reader.result);
            reader.onerror = () => reject(reader.error);
            reader.readAsDataURL(blob);
        });
    };

    const blobToUint8Array = async (blob) => {
        const arrayBuffer = await blob.arrayBuffer();
        try {
            return new Uint8Array(structuredClone(arrayBuffer, { transfer: [arrayBuffer] }));
        } catch (_) {
            return new Uint8Array(arrayBuffer);
        }
    };

    const downloadZipArchive = async (blobs, filenameElements, mediaURLs, container, bookmarkPromise) => {
        try {
            const files = {};
            const filenames = blobs.map((_, index) => {
                const mediaInfo = getMediaInfoFromUrl(mediaURLs[index]);
                return generateFilename(filenameElements, mediaInfo.typeLabel, index + 1, mediaInfo.ext);
            });
            const uint8Arrays = await Promise.all(blobs.map(blob => blobToUint8Array(blob)));
            uint8Arrays.forEach((uint8Array, index) => {
                files[filenames[index]] = uint8Array;
            });

            const zipData = await new Promise((resolve, reject) => {
                fflate.zip(files, { level: 0 }, (err, out) => {
                    if (err) {
                        console.error("ZIP archive creation failed:", err);
                        reject(err);
                    } else {
                        resolve(out);
                    }
                });
            });

            const zipBlob = new Blob([zipData], { type: 'application/zip' });
            console.log(`[TMD] downloadZipArchive: ZIP生成完了。総サイズ: ${(zipBlob.size / 1024 / 1024).toFixed(2)} MB`);
            const a = document.createElement("a");
            a.download = generateFilename(filenameElements, 'medias', '', 'zip');

            if (enableDownloadHistorySync && isAppleMobile) {
                clickBookmarkButton(container);
                await bookmarkPromise;
            }

            if (isAppleMobile && downloadMode === 'dataurl') {
                a.href = await blobToDataURL(zipBlob);
            } else {
                a.href = URL.createObjectURL(zipBlob);
            }

            document.body.appendChild(a);
            a.click();
            a.remove();

            if (!isAppleMobile && a.href.startsWith('blob:')) {
                setTimeout(() => URL.revokeObjectURL(a.href), 1000);
            }
            console.log("[TMD] downloadZipArchive: ZIP処理がすべて完了しました。");
        } catch (error) {
            console.error("[TMD] downloadZipArchive: エラーが発生しました:", error);
            alert(getCurrentLanguage() === 'ja'
                ? "ZIPダウンロード処理中にエラーが発生しました。コンソールログをご確認ください。"
                : "An error occurred during ZIP download. Please check the console log.");
        }
    };

    const downloadBlobAsFile = async (blob, filename, container, bookmarkPromise) => {
        try {
            const a = document.createElement("a");
            a.download = filename;

            if (enableDownloadHistorySync && isAppleMobile) {
                clickBookmarkButton(container);
                await bookmarkPromise;
            }

            if (isAppleMobile && downloadMode === 'dataurl') {
                a.href = await blobToDataURL(blob);
            } else {
                a.href = URL.createObjectURL(blob);
            }

            document.body.appendChild(a);
            a.click();
            a.remove();

            if (!isAppleMobile && a.href.startsWith('blob:')) {
                setTimeout(() => URL.revokeObjectURL(a.href), 1000);
            }
            console.log("[TMD] downloadBlobAsFile: 単一ダウンロード処理が完了しました。");
        } catch (error) {
            console.error("[TMD] downloadBlobAsFile: エラーが発生しました:", error);
            alert(getCurrentLanguage() === 'ja'
                ? "ダウンロード処理中にエラーが発生しました。コンソールログをご確認ください。"
                : "An error occurred during download. Please check the console log.");
        }
    };

    const inferMimeType = (ext, fallbackType) => {
        switch ((ext || '').toLowerCase()) {
            case 'jpg':
            case 'jpeg': return 'image/jpeg';
            case 'png': return 'image/png';
            case 'webp': return 'image/webp';
            case 'gif': return 'image/gif';
            case 'mp4': return 'video/mp4';
            case 'webm': return 'video/webm';
            default: return fallbackType || 'application/octet-stream';
        }
    };

    const downloadMediaWithFetchStream = async (mediaSrcURL) => {
        const headers = { 'User-Agent': userAgent };
        console.log(`[TMD] downloadMediaWithFetchStream: フェッチ開始 URL: ${mediaSrcURL}`);
        try {
            let res = await gmFetch(mediaSrcURL, { headers, responseType: 'blob' });
            if (!res.ok && mediaSrcURL.includes('name=orig')) {
                const fallbackUrl = mediaSrcURL.replace('name=orig', 'name=4096x4096');
                res = await gmFetch(fallbackUrl, { headers, responseType: 'blob' });
            }
            if (!res.ok) throw new Error(`HTTP error! status: ${res.status}`);

            const originalBlob = await res.blob();
            console.log(`[TMD] downloadMediaWithFetchStream: フェッチ成功。ステータス: ${res.status}, オリジナルMIME: ${originalBlob.type}, サイズ: ${(originalBlob.size / 1024 / 1024).toFixed(2)} MB`);

            const mediaInfo = getMediaInfoFromUrl(mediaSrcURL);
            const inferredMimeType = inferMimeType(mediaInfo.ext, originalBlob.type);
            if (!originalBlob.type || originalBlob.type !== inferredMimeType) {
                return originalBlob.slice(0, originalBlob.size, inferredMimeType);
            }
            return originalBlob;
        } catch (error) {
            console.error(`[TMD] downloadMediaWithFetchStream: フェッチ中にエラーが発生しました URL: ${mediaSrcURL}`, error);
            return null;
        }
    };

    const downloadMedia = async (allMediaURLs, filenameElements, btn_down, container, bookmarkPromise) => {
        const mediaCount = allMediaURLs.length;
        if (mediaCount === 1) {
            const mediaURL = allMediaURLs[0];
            const blob = await downloadMediaWithFetchStream(mediaURL);
            if (blob) {
                const mediaInfo = getMediaInfoFromUrl(mediaURL);
                const filename = generateFilename(filenameElements, mediaInfo.typeLabel, 1, mediaInfo.ext);
                await downloadBlobAsFile(blob, filename, container, bookmarkPromise);
                markPostAsDownloadedIndexedDB(filenameElements.postId);
                setTimeout(() => {
                    status(btn_down, 'completed');
                    if (enableDownloadHistorySync && !isAppleMobile) clickBookmarkButton(container);
                }, 300);
            } else {
                console.error("[TMD] downloadMedia: 単一ファイルダウンロードに失敗しました（Blobがnull）。");
                status(btn_down, 'failed');
                setTimeout(() => status(btn_down, 'download'), 3000);
            }
        } else if (mediaCount > 1) {
            const blobs = (await Promise.all(allMediaURLs.map(url => downloadMediaWithFetchStream(url)))).filter(Boolean);
            if (blobs.length === mediaCount) {
                if (isMobile) {
                    await downloadZipArchive(blobs, filenameElements, allMediaURLs, container, bookmarkPromise);
                } else {
                    for (const [index, blob] of blobs.entries()) {
                        const mediaURL = allMediaURLs[index];
                        const mediaInfo = getMediaInfoFromUrl(mediaURL);
                        const filename = generateFilename(filenameElements, mediaInfo.typeLabel, index + 1, mediaInfo.ext);
                        await downloadBlobAsFile(blob, filename, container, bookmarkPromise);
                    }
                }
                markPostAsDownloadedIndexedDB(filenameElements.postId);
                setTimeout(() => {
                    status(btn_down, 'completed');
                    if (enableDownloadHistorySync && !isAppleMobile) clickBookmarkButton(container);
                }, 300);
            } else {
                console.error(`[TMD] downloadMedia: 複数ファイルダウンロードの一部でフェッチに失敗しました。取得成功数: ${blobs.length}/${mediaCount}`);
                status(btn_down, 'failed');
                setTimeout(() => status(btn_down, 'download'), 3000);
            }
        }
    };

    // =========================================================================
    // Download Button Construction & Injection (x-web & legacy responsive-web)
    // =========================================================================
    const DOWNLOAD_SVG_GROUPS = `
        <g class="download"><path d="M12 16 17.7 10.3 16.29 8.88 13 12.18 V2.59 h-2 v9.59 L7.7 8.88 6.29 10.3 Z M21 15l-.02 3.51c0 1.38-1.12 2.49-2.5 2.49H5.5C4.11 21 3 19.88 3 18.5V15h2v3.5c0 .28.22.5.5.5h12.98c.28 0 .5-.22.5-.5L19 15h2z" fill="currentColor" stroke="currentColor" stroke-width="0.20" stroke-linecap="round" /></g>
        <g class="loading"><circle cx="12" cy="12" r="10" fill="none" stroke="#1DA1F2" stroke-width="4" opacity="0.4" /><path d="M12,2 a10,10 0 0 1 10,10" fill="none" stroke="#1DA1F2" stroke-width="4" stroke-linecap="round" /></g>
        <g class="failed"><circle cx="12" cy="12" r="11" fill="#f33" stroke="currentColor" stroke-width="2" opacity="0.8" /><path d="M14,5 a1,1 0 0 0 -4,0 l0.5,9.5 a1.5,1.5 0 0 0 3,0 z M12,17 a2,2 0 0 0 0,4 a2,2 0 0 0 0,-4" fill="#fff" stroke="none" /></g>
        <g class="completed"><path d="M21 15l-.02 3.51c0 1.38-1.12 2.49-2.5 2.49H5.5C4.11 21 3 19.88 3 18.5V15h2v3.5c0 .28.22.5.5.5h12.98c.28 0 .5-.22.5-.5L19 15h2z M 7 10 l 3 4 q 1 1 2 0 l 8 -11 l -1.65 -1.2 l -7.35 10.1063 l -2.355 -3.14" fill="rgba(29, 161, 242, 1)" stroke="#1DA1F2" stroke-width="0.20" stroke-linecap="round" /></g>
    `;

    const buildXWebDownloadButton = (shareBtn, titleText) => {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = `${shareBtn.className || 'group x-engagement-button transition-colors hover:text-brand text-secondary'} tmd-down download`;
        btn.title = titleText;
        btn.setAttribute('aria-label', titleText);

        const sharePill = shareBtn.querySelector('.x-engagement-pill');
        const pillClass = sharePill
            ? sharePill.className
            : 'x-engagement-pill h-9 [&>:first-child]:size-[18.75px] before:bg-brand/10 w-9 justify-center px-0';

        btn.innerHTML = `
            <span class="${pillClass}">
                <svg fill="currentColor" viewBox="0 0 24 24" display="flex" role="img" aria-hidden="true" width="1em" height="1em">
                    ${DOWNLOAD_SVG_GROUPS}
                </svg>
            </span>
        `;
        return btn;
    };

    const createDownloadButton = (container) => {
        const btn_group = findEngagementGroup(container);
        if (!btn_group || btn_group.querySelector('.tmd-down')) return;

        const lang = getCurrentLanguage();
        const titleText = lang === 'ja'
            ? '画像と動画をダウンロード（右クリックで設定）'
            : 'Download images and videos (Right-click for settings)';

        let btn_down = null;
        let insertParent = null;
        let insertAfterNode = null;

        // Path A: Modern x-web engagement bar
        const xwebShareBtn = btn_group.querySelector('button[data-engagement-action="share"], [data-engagement-action="share"] button');
        if (xwebShareBtn) {
            btn_down = buildXWebDownloadButton(xwebShareBtn, titleText);
            const shareAnchor = xwebShareBtn.closest('[data-engagement-action="share"]') || xwebShareBtn;
            insertParent = shareAnchor.parentElement || btn_group;
            insertAfterNode = shareAnchor;
        } else {
            // Path B: Legacy responsive-web engagement bar
            const lastInner = Array.from(btn_group.querySelectorAll(':scope>div>div, li.tweet-action-item>a, li.tweet-detail-action-item>a')).pop();
            const btn_share = lastInner?.parentNode;
            if (!btn_share) return;

            btn_down = btn_share.cloneNode(true);
            btn_down.classList.add('tmd-down', 'download');
            const btnElem = btn_down.querySelector('button') || btn_down;
            btnElem.removeAttribute('disabled');
            btnElem.removeAttribute('id');
            btnElem.removeAttribute('aria-haspopup');
            btnElem.removeAttribute('aria-expanded');
            btnElem.title = titleText;
            btnElem.setAttribute('aria-label', titleText);

            const svg = btn_down.querySelector('svg');
            if (!svg) return;
            svg.setAttribute('viewBox', '0 0 24 24');
            svg.innerHTML = DOWNLOAD_SVG_GROUPS;

            insertParent = btn_group;
            insertAfterNode = btn_share;
        }

        const bookmarkBtn = findBookmarkButton(container);
        const isBookmarked = isBookmarkButtonActive(bookmarkBtn);

        const initialElements = getTweetFilenameElements(getMainTweetUrl(container), container);
        if (initialElements) {
            const cached = tweetDataCache.get(String(initialElements.postId));
            if (downloadedPostsCache.has(initialElements.postId)) {
                status(btn_down, 'completed');
            } else if (enableDownloadHistorySync && (isBookmarked || cached?.bookmarked === true)) {
                status(btn_down, 'completed');
                markPostAsDownloadedIndexedDB(initialElements.postId);
            }
        }

        btn_down.addEventListener('contextmenu', (e) => {
            e.preventDefault();
            e.stopPropagation();
            openSettingsModal();
        });

        btn_down.addEventListener('click', async (e) => {
            e.preventDefault();
            e.stopPropagation();

            if (btn_down.classList.contains('loading')) return;
            const buttonStateBeforeClick = btn_down.classList.contains('completed') ? 'completed' : 'download';
            status(btn_down, 'loading');

            const mainTweetUrl = getMainTweetUrl(container);
            const filenameElements = getTweetFilenameElements(mainTweetUrl, container);
            if (!filenameElements) {
                console.error("[TMD] btn_down.onclick: ツイート情報 (postId) の取得に失敗しました。");
                alert(lang === 'ja' ? "ツイート情報を取得できませんでした。" : "Could not retrieve post information.");
                status(btn_down, 'download');
                return;
            }

            if (enableDownloadHistorySync && buttonStateBeforeClick !== 'completed') {
                const isAlreadyBookmarked = await checkBookmarkStatus(
                    filenameElements.userId,
                    filenameElements.postId,
                    filenameElements.postTime,
                    container
                );
                if (isAlreadyBookmarked) {
                    if (!getAlreadyBookmarkedMessage()) {
                        status(btn_down, 'completed');
                        markPostAsDownloadedIndexedDB(filenameElements.postId);
                        return;
                    }
                }
            }

            const bookmarkPromise = waitForBookmarkStateChange(container);

            try {
                const mediaData = await getMediaURLs(container, filenameElements);
                const mediaUrls = mediaData.orderedURLs?.length
                    ? mediaData.orderedURLs
                    : [...mediaData.imageURLs, ...mediaData.gifURLs, ...mediaData.videoURLs];

                if (mediaUrls.length === 0) {
                    console.warn("[TMD] btn_down.onclick: 抽出されたメディアURLが0件です。ダウンロードを中断します。");
                    alert(getNoImageMessage());
                    status(btn_down, 'download');
                    return;
                }
                await downloadMedia(mediaUrls, filenameElements, btn_down, container, bookmarkPromise);
            } catch (err) {
                console.error("[TMD] Download error:", err);
                status(btn_down, 'failed');
                setTimeout(() => status(btn_down, 'download'), 3000);
            }
        });

        insertParent.insertBefore(btn_down, insertAfterNode.nextSibling);
    };

    const processTweetContainer = (container) => {
        const btnGroup = findEngagementGroup(container);
        if (!btnGroup || btnGroup.querySelector('.tmd-down')) return;

        const tweetUrl = getMainTweetUrl(container);
        const filenameElements = getTweetFilenameElements(tweetUrl, container);
        if (!filenameElements) return;

        const mediaElems = getValidMediaElements(container, filenameElements.postId);
        const mediaCount = mediaElems.images.length + mediaElems.videos.length + mediaElems.gifs.length;
        if (mediaCount > 0) {
            createDownloadButton(container);
        }
    };

    const processArticles = () => {
        injectStyles();
        scanSsrScriptsInDocument();
        injectSettingsMenu();

        // 1. All x-web and legacy <article> tweets (excluding embedded quoted tweets)
        const articles = document.querySelectorAll('article');
        articles.forEach(article => {
            if (article.closest(QUOTED_TWEET_SELECTOR)) return;
            processTweetContainer(article);
        });

        // 2. Fullscreen MediaViewer / Lightbox dialogs without an <article> wrapper
        const dialogs = document.querySelectorAll('[role="dialog"]');
        dialogs.forEach(dialog => {
            if (dialog.querySelector('article')) return;
            if (findEngagementGroup(dialog)) {
                processTweetContainer(dialog);
            }
        });
    };

    let processTimeout = null;
    const debouncedProcessArticles = () => {
        clearTimeout(processTimeout);
        processTimeout = setTimeout(processArticles, 100);
    };

    const startObserver = () => {
        const target = document.body || document.documentElement;
        if (!target) return;
        const observer = new MutationObserver(debouncedProcessArticles);
        observer.observe(target, { childList: true, subtree: true });
        processArticles();
    };

    if (document.body) {
        startObserver();
    } else {
        window.addEventListener('DOMContentLoaded', startObserver, { once: true });
    }
    window.addEventListener('load', debouncedProcessArticles);
    window.addEventListener('popstate', debouncedProcessArticles);
    window.addEventListener('hashchange', debouncedProcessArticles);

})();
