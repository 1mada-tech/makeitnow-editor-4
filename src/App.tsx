import { useState, useEffect, useRef } from 'react';

const STORAGE_KEY = 'anime-reviews-v4';
const SETTINGS_KEY = 'anime-settings-v4';
const WATCHLIST_KEY = 'anime-watchlist-v1';
const DRAFT_KEY = 'anime-draft-v1';

function load(key, def) {
  try {
    return JSON.parse(localStorage.getItem(key) || JSON.stringify(def));
  } catch {
    return def;
  }
}
function save(key, val) {
  try {
    localStorage.setItem(key, JSON.stringify(val));
  } catch {}
}

function xCharCount(text) {
  let c = 0;
  for (const ch of text) c += ch.codePointAt(0) > 0x7f ? 2 : 1;
  return Math.ceil(c / 2);
}
function applyFormat(fmt, num) {
  return fmt
    .replace(/\{n:(\d+)\}/g, (_, d) => String(num).padStart(parseInt(d), '0'))
    .replace(/\{n\}/g, String(num));
}
function buildFmt(prefix, suffix, zeroPad) {
  return prefix + (zeroPad ? '{n:02}' : '{n}') + suffix;
}

// 文字列から色を決定するハッシュ
const BADGE_COLORS = [
  ['#FF6B9D', '#FF6B9D22'],
  ['#7B61FF', '#7B61FF22'],
  ['#00C2A8', '#00C2A822'],
  ['#FFD93D', '#FFD93D22'],
  ['#FF8C42', '#FF8C4222'],
  ['#6BCB77', '#6BCB7722'],
  ['#4D96FF', '#4D96FF22'],
  ['#FF6B6B', '#FF6B6B22'],
];
function getBadgeColor(str) {
  let h = 0;
  for (const c of str) h = (h * 31 + c.charCodeAt(0)) & 0xffff;
  return BADGE_COLORS[h % BADGE_COLORS.length];
}

// プレビュー文字列を組み立て（空欄省略、末尾。自動付与、改行なし）
function buildPreview(animeName, epDisplay, fields) {
  const parts = [];
  if (animeName) parts.push(`『${animeName}』`);
  if (epDisplay) parts.push(`${epDisplay}。`);
  ['muDai', 'suji', 'nuke', 'dosa'].forEach((k) => {
    if (fields[k]?.trim()) parts.push(`${fields[k].trim()}。`);
  });
  return parts.join('');
}

const X_LIMIT = 140;
const ACCENT = '#FF4D8D'; // ビビッドピンク
const ACCENT2 = '#6C63FF'; // パープル
const ACCENT3 = '#00C2A8'; // ミントグリーン
const YELLOW = '#FFD93D'; // イエロー
const BG = '#F7F0FF'; // ラベンダー白
const CARD = '#FFFFFF'; // 白カード
const CARD2 = '#EDE8FF'; // 薄パープル
const TEXT = '#1A1040'; // 濃紺
const MUTED = '#9B93C0'; // くすみパープル
const GREEN = '#00C2A8';
const SAKURA_POP = '#FF4D8D';
const SAKURA_POP_POP = '#FF4D8D';

const s = {
  root: {
    fontFamily: "'M PLUS Rounded 1c', sans-serif",
    background: BG,
    minHeight: '100vh',
    maxWidth: 480,
    margin: '0 auto',
    color: TEXT,
    paddingBottom: 40,
    overflowX: 'hidden',
  },
  header: {
    padding: '16px 20px 12px',
    borderBottom: `2px solid ${CARD2}`,
    background: BG,
    position: 'sticky',
    top: 0,
    zIndex: 10,
  },
  headerTitle: {
    fontSize: 20,
    fontWeight: 900,
    letterSpacing: '0.04em',
    background: `linear-gradient(90deg,${ACCENT},${ACCENT2})`,
    WebkitBackgroundClip: 'text',
    WebkitTextFillColor: 'transparent',
    margin: 0,
    lineHeight: 1.2,
  },
  headerSub: {
    fontSize: 10,
    color: MUTED,
    letterSpacing: '0.12em',
    marginTop: 2,
  },
  chipRow: {
    display: 'flex',
    gap: 8,
    overflowX: 'auto',
    padding: '12px 16px 0',
    scrollbarWidth: 'none',
  },
  chip: (a) => ({
    flexShrink: 0,
    padding: '7px 16px',
    borderRadius: 999,
    border: 'none',
    background: a ? `linear-gradient(135deg,${ACCENT},${ACCENT2})` : CARD,
    color: a ? '#fff' : MUTED,
    fontSize: 13,
    fontWeight: 700,
    cursor: 'pointer',
    fontFamily: 'inherit',
    transition: 'all 0.15s',
    whiteSpace: 'nowrap',
    boxShadow: a ? `0 3px 12px ${ACCENT}44` : '0 2px 8px #0001',
  }),
  section: { padding: '12px 16px 0' },
  label: {
    fontSize: 10,
    color: MUTED,
    letterSpacing: '0.12em',
    fontWeight: 700,
    marginBottom: 6,
    display: 'block',
    textTransform: 'uppercase',
  },
  input: {
    width: '100%',
    background: CARD,
    border: `2px solid ${CARD2}`,
    borderRadius: 16,
    padding: '11px 14px',
    color: TEXT,
    fontSize: 15,
    outline: 'none',
    boxSizing: 'border-box',
    fontFamily: 'inherit',
    transition: 'border-color 0.2s',
    boxShadow: '0 2px 8px #0001',
  },
  iconBtn: (c) => ({
    padding: '9px 13px',
    borderRadius: 14,
    border: 'none',
    background: `${c}18`,
    color: c,
    fontSize: 15,
    fontWeight: 700,
    cursor: 'pointer',
    fontFamily: 'inherit',
    transition: 'all 0.15s',
  }),
  fmtBox: {
    background: CARD,
    border: `2px solid ${CARD2}`,
    borderRadius: 20,
    padding: '14px',
    marginTop: 8,
    boxShadow: '0 2px 8px #0001',
  },
  presetChip: (a) => ({
    padding: '7px 14px',
    borderRadius: 999,
    border: 'none',
    background: a ? `linear-gradient(135deg,${ACCENT2},${ACCENT})` : CARD2,
    color: a ? '#fff' : MUTED,
    fontSize: 12,
    fontWeight: 700,
    cursor: 'pointer',
    fontFamily: 'inherit',
    transition: 'all 0.15s',
    boxShadow: a ? `0 2px 8px ${ACCENT2}44` : 'none',
  }),
  // SDN入力エリア（独立カード）
  sdnBox: {
    margin: '12px 16px 0',
    display: 'flex',
    flexDirection: 'column',
    gap: 8,
  },
  sdnRow: (focused) => ({
    display: 'flex',
    alignItems: 'center',
    background: CARD,
    border: `2px solid ${focused ? ACCENT : CARD2}`,
    borderRadius: 18,
    padding: '0 14px',
    boxShadow: focused ? `0 4px 16px ${ACCENT}22` : '0 2px 8px #0001',
    transition: 'all 0.2s',
  }),
  sdnLabel: (visible) => ({
    fontSize: 11,
    color: ACCENT2,
    fontWeight: 700,
    letterSpacing: '0.08em',
    width: 44,
    flexShrink: 0,
    opacity: visible ? 1 : 0,
    transition: 'opacity 0.2s',
  }),
  sdnInput: {
    flex: 1,
    background: 'transparent',
    border: 'none',
    outline: 'none',
    color: TEXT,
    fontSize: 15,
    padding: '13px 0',
    fontFamily: 'inherit',
    lineHeight: 1.5,
  },
  // プレビューエリア
  previewBox: {
    margin: '12px 16px 0',
    background: `linear-gradient(135deg, ${ACCENT}18, ${ACCENT2}18)`,
    border: `2px solid ${ACCENT}33`,
    borderRadius: 24,
    padding: '18px',
    boxShadow: `0 4px 20px ${ACCENT}22`,
  },
  previewText: {
    fontSize: 15,
    lineHeight: 1.9,
    whiteSpace: 'pre-wrap',
    wordBreak: 'break-all',
    minHeight: 60,
    color: TEXT,
  },
  previewCount: {
    textAlign: 'right',
    marginTop: 10,
    fontSize: 13,
    fontVariantNumeric: 'tabular-nums',
    fontWeight: 700,
  },
  // ボタン
  saveBtn: (disabled) => ({
    width: '100%',
    marginTop: 12,
    padding: '14px 0',
    border: 'none',
    borderRadius: 999,
    background: disabled
      ? CARD2
      : `linear-gradient(135deg,${ACCENT},${ACCENT2})`,
    color: disabled ? MUTED : '#fff',
    fontSize: 15,
    fontWeight: 700,
    cursor: disabled ? 'not-allowed' : 'pointer',
    letterSpacing: '0.08em',
    transition: 'all 0.2s',
    boxShadow: disabled ? 'none' : `0 6px 24px ${ACCENT}55`,
  }),
  savedMsg: {
    textAlign: 'center',
    marginTop: 6,
    fontSize: 12,
    color: ACCENT3,
    fontWeight: 700,
    animation: 'fadeIn 0.3s ease',
  },
  copyBtn: {
    width: '100%',
    marginTop: 8,
    padding: '13px 0',
    border: 'none',
    borderRadius: 999,
    background: `linear-gradient(135deg,${ACCENT2},${ACCENT3})`,
    color: '#fff',
    fontSize: 14,
    fontWeight: 700,
    cursor: 'pointer',
    letterSpacing: '0.06em',
    fontFamily: 'inherit',
    boxShadow: `0 4px 16px ${ACCENT2}44`,
  },
  divider: {
    height: 2,
    background: CARD2,
    margin: '20px 16px 0',
    borderRadius: 999,
  },
  sectionHeader: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: '16px 16px 0',
  },
  sectionTitle: {
    fontSize: 11,
    color: MUTED,
    letterSpacing: '0.12em',
    fontWeight: 700,
    textTransform: 'uppercase',
  },
  card: {
    background: CARD,
    border: `2px solid ${CARD2}`,
    borderRadius: 20,
    padding: '14px 16px',
    boxShadow: '0 2px 10px #0001',
  },
  reviewMeta: {
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 8,
  },
  epBadge: {
    fontSize: 11,
    color: '#fff',
    fontWeight: 700,
    background: `linear-gradient(135deg,${ACCENT},${ACCENT2})`,
    padding: '4px 10px',
    borderRadius: 999,
    boxShadow: `0 2px 8px ${ACCENT}44`,
  },
  date: { fontSize: 11, color: MUTED },
  reviewText: {
    fontSize: 13,
    lineHeight: 1.75,
    color: TEXT,
    whiteSpace: 'pre-wrap',
    wordBreak: 'break-all',
  },
  actions: { display: 'flex', gap: 8, marginTop: 10 },
  actionBtn: (c) => ({
    flex: 1,
    padding: '8px 0',
    border: 'none',
    borderRadius: 999,
    background: `${c}18`,
    color: c,
    fontSize: 12,
    fontWeight: 700,
    cursor: 'pointer',
    fontFamily: 'inherit',
    transition: 'all 0.15s',
  }),
  backBtn: {
    display: 'flex',
    alignItems: 'center',
    gap: 6,
    color: ACCENT,
    background: 'none',
    border: 'none',
    fontSize: 13,
    fontWeight: 700,
    cursor: 'pointer',
    padding: 0,
    fontFamily: 'inherit',
  },
  emptyMsg: {
    textAlign: 'center',
    color: MUTED,
    fontSize: 13,
    padding: '24px 20px',
    lineHeight: 2,
  },
  overlay: {
    position: 'fixed',
    inset: 0,
    background: '#0008',
    zIndex: 100,
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
  },
  dialog: {
    background: CARD,
    borderRadius: 24,
    padding: '24px 20px',
    width: '80%',
    maxWidth: 320,
    boxShadow: '0 8px 32px #0004',
  },
  dialogTitle: {
    fontSize: 16,
    fontWeight: 900,
    color: TEXT,
    marginBottom: 8,
    textAlign: 'center',
  },
  dialogMsg: {
    fontSize: 13,
    color: MUTED,
    textAlign: 'center',
    marginBottom: 20,
    lineHeight: 1.7,
  },
  dialogBtns: { display: 'flex', gap: 10 },
  dialogCancel: {
    flex: 1,
    padding: '11px 0',
    border: `2px solid ${CARD2}`,
    borderRadius: 999,
    background: CARD2,
    color: MUTED,
    fontSize: 14,
    fontWeight: 700,
    cursor: 'pointer',
    fontFamily: 'inherit',
  },
  dialogDelete: {
    flex: 1,
    padding: '11px 0',
    border: 'none',
    borderRadius: 999,
    background: 'linear-gradient(135deg,#FF4444,#FF8888)',
    color: '#fff',
    fontSize: 14,
    fontWeight: 700,
    cursor: 'pointer',
    fontFamily: 'inherit',
    boxShadow: '0 4px 12px #FF444444',
  },
  tileGrid: {
    padding: '10px 16px 0',
    display: 'flex',
    flexWrap: 'wrap',
    gap: 8,
  },
  tile: (active) => ({
    width: 56,
    height: 56,
    borderRadius: 14,
    border: `2px solid ${active ? ACCENT : CARD2}`,
    background: active ? `linear-gradient(135deg,${ACCENT},${ACCENT2})` : CARD,
    color: active ? '#fff' : TEXT,
    fontSize: 13,
    fontWeight: 700,
    cursor: 'pointer',
    fontFamily: 'inherit',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    boxShadow: active ? `0 4px 12px ${ACCENT}44` : '0 2px 6px #0001',
    transition: 'all 0.15s',
  }),
};

function SDNInput({ fields, setFields, refs, onInput }) {
  const rows = [
    { key: 'muDai', placeholder: '' },
    { key: 'suji', placeholder: 'スジ' },
    { key: 'nuke', placeholder: 'ヌケ' },
    { key: 'dosa', placeholder: 'ドウサ' },
  ];
  const [focused, setFocused] = useState(null);

  function handleKey(e, idx) {
    if (e.key === 'Enter') {
      e.preventDefault();
      const next = refs[idx + 1];
      if (next?.current) next.current.focus();
    }
  }

  return (
    <div style={s.sdnBox}>
      {rows.map(({ key, placeholder }, idx) => {
        const isFocused = focused === key;
        return (
          <div key={key} style={s.sdnRow(isFocused)}>
            <input
              ref={refs[idx]}
              style={{ ...s.sdnInput, padding: '13px 14px' }}
              value={fields[key]}
              placeholder={placeholder}
              onChange={(e) => {
                setFields((prev) => ({ ...prev, [key]: e.target.value }));
                onInput?.();
              }}
              onFocus={() => setFocused(key)}
              onBlur={() => setFocused(null)}
              onKeyDown={(e) => handleKey(e, idx)}
            />
          </div>
        );
      })}
    </div>
  );
}

export default function App() {
  const [reviews, setReviews] = useState(() => load(STORAGE_KEY, []));
  const [settings, setSettings] = useState(() => load(SETTINGS_KEY, {}));
  const [watchlist, setWatchlist] = useState(() => load(WATCHLIST_KEY, []));
  const [anime, setAnime] = useState('');
  const [epNum, setEpNum] = useState('');
  const [showFmtPicker, setShowFmtPicker] = useState(false);
  const [fmtPrefix, setFmtPrefix] = useState('第');
  const [fmtSuffix, setFmtSuffix] = useState('話');
  const [fmtZero, setFmtZero] = useState(false);
  const [fields, setFields] = useState(() => {
    try {
      return (
        JSON.parse(localStorage.getItem(DRAFT_KEY) || 'null') || {
          muDai: '',
          suji: '',
          nuke: '',
          dosa: '',
        }
      );
    } catch {
      return { muDai: '', suji: '', nuke: '', dosa: '' };
    }
  });
  const [saved, setSaved] = useState(false);
  const [copiedId, setCopiedId] = useState(null);
  const [viewerMode, setViewerMode] = useState(null);
  const [recallId, setRecallId] = useState(null); // 呼び出し中のreview ID
  const [editingId, setEditingId] = useState(null); // 編集中のreview ID
  const [confirmDelete, setConfirmDelete] = useState(null); // 削除確認中のchip名
  const [confirmDeleteReview, setConfirmDeleteReview] = useState(null); // 削除確認中のreview ID
  const [freeAnime, setFreeAnime] = useState(''); // FREEモードの作品名

  const sdnRefs = [useRef(), useRef(), useRef(), useRef()];

  useEffect(() => {
    save(STORAGE_KEY, reviews);
  }, [reviews]);
  useEffect(() => {
    save(SETTINGS_KEY, settings);
  }, [settings]);
  useEffect(() => {
    save(WATCHLIST_KEY, watchlist);
  }, [watchlist]);
  useEffect(() => {
    try {
      localStorage.setItem(DRAFT_KEY, JSON.stringify(fields));
    } catch {}
  }, [fields]);

  useEffect(() => {
    if (!anime.trim() || anime === '__FREE__') {
      setEpNum('');
      setShowFmtPicker(false);
      return;
    }
    const name = anime.trim();
    const past = reviews.filter((r) => r.anime === name && r.epNum != null);
    if (past.length > 0) {
      setEpNum(String(past[0].epNum + 1));
      setShowFmtPicker(false);
    } else {
      setEpNum('1');
      setShowFmtPicker(true);
    }
  }, [anime]);

  const isFreeMode = anime === '__FREE__';
  const animeName = isFreeMode ? freeAnime.trim() : anime.trim();
  const fmt = settings[animeName]?.format || '第{n}話';
  const numVal = parseInt(epNum, 10);
  const epDisplay =
    !isNaN(numVal) && epNum !== '' ? applyFormat(fmt, numVal) : '';
  const isFirstEp = reviews.filter((r) => r.anime === animeName).length === 0;

  function setFormat(newFmt) {
    if (!animeName) return;
    setSettings((prev) => ({
      ...prev,
      [animeName]: { ...prev[animeName], format: newFmt },
    }));
  }

  const draftPreview = buildPreview(animeName, epDisplay, fields);
  const recalledReview = recallId
    ? reviews.find((r) => r.id === recallId)
    : null;
  const previewText = recalledReview ? recalledReview.text : draftPreview;
  const isRecalling = !!recalledReview;
  const count = xCharCount(previewText);
  const over = count > X_LIMIT;
  const hasContent = fields.muDai || fields.suji || fields.nuke || fields.dosa;
  const canSave = animeName && hasContent && !over;

  function handleMakeItNow() {
    if (!previewText) return;
    navigator.clipboard.writeText(previewText).catch(() => {});
    if (canSave) {
      const entry = {
        id: editingId || Date.now(),
        anime: animeName,
        epNum: isNaN(numVal) ? null : numVal,
        epDisplay,
        text: previewText,
        date: new Date().toLocaleDateString('ja-JP'),
        isFree: isFreeMode,
      };
      if (editingId) {
        // 元エントリを差し替え
        setReviews((prev) => prev.map((r) => (r.id === editingId ? entry : r)));
        setEditingId(null);
      } else {
        setReviews((prev) => [entry, ...prev]);
      }
      setFields({ muDai: '', suji: '', nuke: '', dosa: '' });
      try {
        localStorage.removeItem(DRAFT_KEY);
      } catch {}
      setEpNum(String((isNaN(numVal) ? 1 : numVal) + 1));
    }
    setSaved(true);
    setTimeout(() => setSaved(false), 2000);
  }

  function handleDelete(id) {
    setReviews((r) => r.filter((x) => x.id !== id));
  }

  function handleCopy(review) {
    navigator.clipboard.writeText(review.text).catch(() => {});
    setCopiedId(review.id);
    setTimeout(() => setCopiedId(null), 1800);
  }

  function selectChip(name) {
    if (confirmDelete === name) return;
    setAnime(name);
    setFreeAnime('');
    setFields({ muDai: '', suji: '', nuke: '', dosa: '' });
    setRecallId(null);
  }

  function deleteChip(name) {
    setWatchlist((prev) => prev.filter((w) => w !== name));
    setReviews((prev) => prev.filter((r) => r.anime !== name));
    if (animeName === name) {
      setAnime('');
      setFields({ muDai: '', suji: '', nuke: '', dosa: '' });
    }
    setConfirmDelete(null);
  }

  function addToWatchlist() {
    const name = animeName;
    if (!name || watchlist.includes(name)) return;
    setWatchlist((prev) => [name, ...prev]);
  }

  const animeGroups = reviews
    .filter((r) => !r.isFree)
    .reduce((acc, r) => {
      if (!acc[r.anime]) acc[r.anime] = [];
      acc[r.anime].push(r);
      return acc;
    }, {});
  const animeNames = Object.keys(animeGroups);
  const chipNames = [...new Set([...watchlist, ...animeNames])];
  // FREEレビュー: watchlistにもanimeGroupsにも入ってない作品名のもの
  const freeReviewList = reviews.filter((r) => r.isFree);

  const viewerReviews =
    !isFreeMode && animeName
      ? [...(animeGroups[animeName] || []).filter((r) => !r.isFree)].reverse()
      : [];

  // プレビューのレンダリング（『』はACCENT、。はSAKURA_POP）
  function renderPreview(text) {
    if (!text)
      return (
        <span style={{ color: MUTED }}>作品名・話数を選んで入力しよう</span>
      );
    return text.split('\n').map((line, i) => {
      const parts = [];
      let rest = line;
      // 『』で囲まれた部分
      const titleMatch = rest.match(/^(『.+?』)(.*)$/);
      if (titleMatch) {
        parts.push(
          <span key="t" style={{ color: ACCENT, fontWeight: 700 }}>
            {titleMatch[1]}
          </span>
        );
        rest = titleMatch[2];
      }
      // 末尾の。をSAKURA_POPに
      if (rest.endsWith('。')) {
        parts.push(<span key="b">{rest.slice(0, -1)}</span>);
        parts.push(
          <span key="p" style={{ color: SAKURA_POP }}>
            。
          </span>
        );
      } else {
        parts.push(<span key="b">{rest}</span>);
      }
      return <div key={i}>{parts}</div>;
    });
  }

  return (
    <>
      <style>{`
        @import url('https://fonts.googleapis.com/css2?family=M+PLUS+Rounded+1c:wght@400;500;700;800;900&display=swap');
        * { box-sizing: border-box; -webkit-tap-highlight-color: transparent; }
        body { margin: 0; background: ${BG}; }
        input::placeholder { color: ${MUTED}; }
        input:focus { border-color: ${ACCENT} !important; }
        @keyframes fadeIn { from{opacity:0;transform:translateY(-4px);}to{opacity:1;transform:translateY(0);} }
        @keyframes slideUp { from{opacity:0;transform:translateY(12px);}to{opacity:1;transform:translateY(0);} }
        .card-anim { animation: slideUp 0.2s ease; }
        ::-webkit-scrollbar { display: none; }
      `}</style>

      {/* 削除確認ダイアログ（チップ） */}
      {confirmDelete && (
        <div style={s.overlay} onClick={() => setConfirmDelete(null)}>
          <div style={s.dialog} onClick={(e) => e.stopPropagation()}>
            <p style={s.dialogTitle}>🗑️ 削除しますか？</p>
            <p style={s.dialogMsg}>
              「{confirmDelete}」と そのアーカイブをすべて削除します。
            </p>
            <div style={s.dialogBtns}>
              <button
                style={s.dialogCancel}
                onClick={() => setConfirmDelete(null)}
              >
                キャンセル
              </button>
              <button
                style={s.dialogDelete}
                onClick={() => deleteChip(confirmDelete)}
              >
                削除
              </button>
            </div>
          </div>
        </div>
      )}

      {/* 削除確認ダイアログ（アーカイブ） */}
      {confirmDeleteReview && (
        <div style={s.overlay} onClick={() => setConfirmDeleteReview(null)}>
          <div style={s.dialog} onClick={(e) => e.stopPropagation()}>
            <p style={s.dialogTitle}>🗑️ 削除しますか？</p>
            <p style={s.dialogMsg}>この感想を削除します。</p>
            <div style={s.dialogBtns}>
              <button
                style={s.dialogCancel}
                onClick={() => setConfirmDeleteReview(null)}
              >
                キャンセル
              </button>
              <button
                style={s.dialogDelete}
                onClick={() => {
                  handleDelete(confirmDeleteReview);
                  setConfirmDeleteReview(null);
                }}
              >
                削除
              </button>
            </div>
          </div>
        </div>
      )}

      <div style={s.root}>
        {/* ヘッダー */}
        <div style={s.header}>
          <p style={s.headerTitle}>マキノエディタ</p>
          <p style={s.headerSub}>ANIME REVIEW EDITOR</p>
        </div>

        {/* 作品チップ */}
        <div style={s.chipRow}>
          {chipNames.map((name) => (
            <button
              key={name}
              style={s.chip(animeName === name)}
              onClick={() => {
                if (confirmDelete !== name) selectChip(name);
              }}
              onContextMenu={(e) => {
                e.preventDefault();
                setConfirmDelete(name);
              }}
              onTouchStart={() => {
                const t = setTimeout(() => setConfirmDelete(name), 600);
                const clear = () => clearTimeout(t);
                window.addEventListener('touchend', clear, { once: true });
                window.addEventListener('touchmove', clear, { once: true });
              }}
            >
              {confirmDelete === name ? `🗑️ ${name}？` : name}
            </button>
          ))}
          <button
            style={{
              ...s.chip(anime === '__FREE__'),
              background:
                anime === '__FREE__'
                  ? `linear-gradient(135deg,${YELLOW},${ACCENT})`
                  : CARD,
              borderColor: anime === '__FREE__' ? YELLOW : undefined,
              color: anime === '__FREE__' ? '#fff' : MUTED,
            }}
            onClick={() => {
              setAnime('__FREE__');
              setFields({ muDai: '', suji: '', nuke: '', dosa: '' });
              setEpNum('');
              setRecallId(null);
            }}
          >
            FREE
          </button>
        </div>

        {/* 作品名 */}
        <div style={s.section}>
          <label style={s.label}>
            {isFreeMode ? '作品名（自由入力）' : '作品名'}
          </label>
          <div style={{ display: 'flex', gap: 8 }}>
            <input
              style={{
                ...s.input,
                borderColor: isFreeMode ? YELLOW : undefined,
              }}
              placeholder={isFreeMode ? '作品名を入力…' : '例：進撃の巨人'}
              value={isFreeMode ? freeAnime : anime}
              onChange={(e) =>
                isFreeMode
                  ? setFreeAnime(e.target.value)
                  : setAnime(e.target.value)
              }
            />
            {animeName && !watchlist.includes(animeName) && (
              <button
                style={{
                  ...s.iconBtn(ACCENT2),
                  fontSize: 12,
                  padding: '9px 11px',
                  whiteSpace: 'nowrap',
                }}
                onClick={addToWatchlist}
              >
                ＋登録
              </button>
            )}
          </div>
        </div>

        {/* 話数 + フォーマット（1行コンパクト） */}
        {animeName && !isFreeMode && (
          <div style={{ ...s.section, marginTop: 10 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <input
                style={{ ...s.input, width: '30%' }}
                placeholder="話数"
                value={epNum}
                onChange={(e) => setEpNum(e.target.value)}
                type="text"
                inputMode="numeric"
              />
              {epNum && (
                <>
                  <button
                    style={s.iconBtn(ACCENT2)}
                    onClick={() => {
                      const n = parseInt(epNum, 10);
                      if (!isNaN(n) && n > 1) setEpNum(String(n - 1));
                    }}
                  >
                    −
                  </button>
                  <button
                    style={s.iconBtn(ACCENT)}
                    onClick={() => {
                      const n = parseInt(epNum, 10);
                      if (!isNaN(n)) setEpNum(String(n + 1));
                    }}
                  >
                    ＋
                  </button>
                </>
              )}
              {epDisplay && (
                <span
                  style={{ fontSize: 13, color: SAKURA_POP, fontWeight: 700 }}
                >
                  {epDisplay}
                </span>
              )}
              <button
                style={{
                  ...s.iconBtn(showFmtPicker ? ACCENT : '#888'),
                  padding: '9px 11px',
                  marginLeft: 'auto',
                }}
                onClick={() => setShowFmtPicker((v) => !v)}
              >
                ⚙️
              </button>
            </div>

            {(isFirstEp || showFmtPicker) && (
              <div style={{ ...s.fmtBox, marginTop: 8 }}>
                <label style={{ ...s.label, marginBottom: 10 }}>
                  {isFirstEp ? '🎬 初回：話数フォーマット' : 'フォーマット変更'}
                </label>
                <div
                  style={{ display: 'flex', alignItems: 'flex-end', gap: 6 }}
                >
                  <div style={{ flex: 1 }}>
                    <label style={{ ...s.label, marginBottom: 4 }}>前</label>
                    <input
                      style={{
                        ...s.input,
                        textAlign: 'center',
                        fontSize: 15,
                        padding: '9px 6px',
                      }}
                      placeholder="第"
                      value={fmtPrefix}
                      onChange={(e) => {
                        setFmtPrefix(e.target.value);
                        setFormat(buildFmt(e.target.value, fmtSuffix, fmtZero));
                      }}
                    />
                  </div>
                  <div style={{ flex: 1 }}>
                    <label
                      style={{
                        ...s.label,
                        marginBottom: 4,
                        textAlign: 'center',
                      }}
                    >
                      数字
                    </label>
                    <input
                      style={{
                        ...s.input,
                        textAlign: 'center',
                        fontSize: 13,
                        padding: '9px 4px',
                        color: MUTED,
                      }}
                      value={fmtZero ? '01,02...' : '1,2...'}
                      readOnly
                      onClick={() => {
                        setFmtZero((v) => !v);
                        setFormat(buildFmt(fmtPrefix, fmtSuffix, !fmtZero));
                      }}
                    />
                  </div>
                  <div style={{ flex: 1 }}>
                    <label style={{ ...s.label, marginBottom: 4 }}>後</label>
                    <input
                      style={{
                        ...s.input,
                        textAlign: 'center',
                        fontSize: 15,
                        padding: '9px 6px',
                      }}
                      placeholder="話"
                      value={fmtSuffix}
                      onChange={(e) => {
                        setFmtSuffix(e.target.value);
                        setFormat(buildFmt(fmtPrefix, e.target.value, fmtZero));
                      }}
                    />
                  </div>
                </div>
                {epNum && !isNaN(numVal) && (
                  <p
                    style={{
                      fontSize: 13,
                      color: SAKURA_POP,
                      marginTop: 8,
                      fontWeight: 700,
                      textAlign: 'center',
                    }}
                  >
                    {applyFormat(fmt, numVal)}
                  </p>
                )}
              </div>
            )}
          </div>
        )}

        {/* プレビューエリア */}
        <div
          style={{
            ...s.previewBox,
            borderColor: editingId ? YELLOW : undefined,
            boxShadow: editingId ? `0 4px 20px ${YELLOW}44` : undefined,
          }}
        >
          <div style={s.previewText}>{renderPreview(previewText)}</div>
          <div
            style={{
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
              marginTop: 10,
            }}
          >
            <div
              style={{
                ...s.previewCount,
                color: over ? ACCENT : count > 120 ? '#FFA040' : MUTED,
                marginTop: 0,
              }}
            >
              {over ? `+${count - X_LIMIT}` : X_LIMIT - count}
            </div>
            {isRecalling && (
              <button
                style={{
                  fontSize: 12,
                  fontWeight: 700,
                  color: ACCENT2,
                  background: `${ACCENT2}18`,
                  border: 'none',
                  borderRadius: 999,
                  padding: '5px 14px',
                  cursor: 'pointer',
                  fontFamily: 'inherit',
                }}
                onClick={() => {
                  if (!recalledReview) return;
                  // テキストをSDNに展開（。で分割して各フィールドに）
                  const lines = recalledReview.text
                    .replace(/^『.+?』/, '')
                    .replace(/^.+?。/, '')
                    .split('。')
                    .map((s) => s.trim())
                    .filter(Boolean);
                  setFields({
                    muDai: lines[0] || '',
                    suji: lines[1] || '',
                    nuke: lines[2] || '',
                    dosa: lines[3] || '',
                  });
                  // 話数も呼び出した回に戻す
                  if (recalledReview.epNum != null) {
                    setEpNum(String(recalledReview.epNum));
                  }
                  setEditingId(recalledReview.id);
                  setRecallId(null);
                }}
              >
                ✏️ 編集
              </button>
            )}
          </div>
        </div>

        {/* SDN入力 */}
        <SDNInput
          fields={fields}
          setFields={setFields}
          refs={sdnRefs}
          onInput={() => setRecallId(null)}
        />

        {/* ボタン */}
        <div style={{ padding: '10px 16px 0' }}>
          <button style={s.copyBtn} onClick={handleMakeItNow}>
            make it now
          </button>
          {saved && <p style={s.savedMsg}>✓ コピー＆保存！</p>}
        </div>

        {/* 仕切り */}
        <div style={s.divider} />

        {/* ビューアーヘッダー */}
        <div style={s.sectionHeader}>
          <span style={s.sectionTitle}>
            {animeName ? `${animeName}` : '作品を選んでね'}
          </span>
          {isRecalling && (
            <button
              style={{
                ...s.actionBtn('#FF4444'),
                flex: 'none',
                padding: '5px 12px',
                fontSize: 11,
              }}
              onClick={() => setRecallId(null)}
            >
              ✕ 閉じる
            </button>
          )}
        </div>

        {/* タイルグリッド（レギュラー作品）*/}
        {!isFreeMode &&
          (viewerReviews.length === 0 ? (
            <p style={s.emptyMsg}>
              {animeName ? 'まだ感想がありません。' : '作品を選んでね。'}
            </p>
          ) : (
            <div style={s.tileGrid}>
              {viewerReviews.map((r) => (
                <button
                  key={r.id}
                  style={s.tile(recallId === r.id)}
                  onClick={() => {
                    if (confirmDeleteReview !== r.id)
                      setRecallId(recallId === r.id ? null : r.id);
                  }}
                  onContextMenu={(e) => {
                    e.preventDefault();
                    setConfirmDeleteReview(r.id);
                  }}
                  onTouchStart={() => {
                    const t = setTimeout(
                      () => setConfirmDeleteReview(r.id),
                      600
                    );
                    const clear = () => clearTimeout(t);
                    window.addEventListener('touchend', clear, { once: true });
                    window.addEventListener('touchmove', clear, { once: true });
                  }}
                >
                  {r.epNum != null ? String(r.epNum) : r.epDisplay || '—'}
                </button>
              ))}
            </div>
          ))}

        {/* FREEリスト */}
        {isFreeMode &&
          (freeReviewList.length === 0 ? (
            <p style={s.emptyMsg}>まだFREE感想がありません。</p>
          ) : (
            <div
              style={{
                padding: '10px 16px 0',
                display: 'flex',
                flexDirection: 'column',
                gap: 8,
              }}
            >
              {freeReviewList.map((r) => (
                <button
                  key={r.id}
                  style={{
                    ...s.card,
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    cursor: 'pointer',
                    border: `2px solid ${recallId === r.id ? ACCENT : CARD2}`,
                    background: recallId === r.id ? `${ACCENT}11` : CARD,
                    fontFamily: 'inherit',
                    width: '100%',
                    textAlign: 'left',
                  }}
                  onClick={() => {
                    if (confirmDeleteReview !== r.id)
                      setRecallId(recallId === r.id ? null : r.id);
                  }}
                  onContextMenu={(e) => {
                    e.preventDefault();
                    setConfirmDeleteReview(r.id);
                  }}
                  onTouchStart={() => {
                    const t = setTimeout(
                      () => setConfirmDeleteReview(r.id),
                      600
                    );
                    const clear = () => clearTimeout(t);
                    window.addEventListener('touchend', clear, { once: true });
                    window.addEventListener('touchmove', clear, { once: true });
                  }}
                >
                  <span
                    style={{
                      fontSize: 13,
                      fontWeight: 700,
                      color: getBadgeColor(r.anime)[0],
                      background: getBadgeColor(r.anime)[1],
                      padding: '4px 12px',
                      borderRadius: 999,
                      display: 'inline-block',
                    }}
                  >
                    {r.anime}
                  </span>
                  <span style={{ fontSize: 11, color: MUTED }}>{r.date}</span>
                </button>
              ))}
            </div>
          ))}
      </div>
    </>
  );
}
