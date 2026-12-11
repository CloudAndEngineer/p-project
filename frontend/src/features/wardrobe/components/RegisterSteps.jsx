import { useRef, useState } from 'react'
import { PICK_GROUPS, SLOTS, attrsOfType, slotLabel, typeLabel, typesOfSlot } from '../../../shared/model/garments.js'
import { DEFAULT_TYPE, previewOutfit } from '../model/preview.js'
import { AvatarStage } from '../../../shared/ui/AvatarStage.jsx'
import { Button } from '../../../shared/ui/Button.jsx'
import { Sheet } from '../../../shared/ui/Sheet.jsx'
import { Spinner } from '../../../shared/ui/Spinner.jsx'
import { answer, asksOf, canStep, colorFromCell, stepColor, summaryOf, unknownOf, valueOf } from '../model/draft.js'
import { GarmentIcon } from './GarmentIcon.jsx'
import styles from './wardrobe.module.css'

const cx = (...c) => c.filter(Boolean).join(' ')

export function Progress({ step }) {
  const labels = ['① 사진', '② 옷 찾기', '③ 확인']
  return (
    <ol className={styles.progress} aria-label={`3단계 중 ${step}단계`}>
      {labels.map((l, i) => (
        <li key={l} className={cx(styles.progressStep, i + 1 < step && styles.progressDone, i + 1 === step && styles.progressCurrent)} aria-current={i + 1 === step ? 'step' : undefined}>
          {l}
        </li>
      ))}
    </ol>
  )
}

function Heading({ title, sub }) {
  return (
    <div className={styles.heading}>
      <h1 className={styles.title}>{title}</h1>
      {sub && <span className={styles.sub}>{sub}</span>}
    </div>
  )
}

// ── R1 등록 방법 ───────────────────────────────────────────────────
const EXAMPLES = [
  ['👕', '펼친 옷'],
  ['🧥', '옷걸이'],
  ['🤳', '거울 셀카'],
  ['🧍', '전신 사진'],
]
export function PickStep({ onCamera, onAlbum, error }) {
  return (
    <>
      <Progress step={1} />
      <Heading title="옷 사진을 올려 주세요" sub="한 장에 여러 벌이 있어도 괜찮아요" />
      <div className={styles.section}>
        <span className={styles.sectionTitle}>이런 사진 모두 OK</span>
        <div className={styles.examples}>
          {EXAMPLES.map(([ico, label]) => (
            <div key={label} className={styles.example}>
              <div className={styles.exampleTile} aria-hidden="true">
                {ico}
                <span className={styles.ok}>OK</span>
              </div>
              {label}
            </div>
          ))}
        </div>
        <span className={styles.note}>밝은 곳에서 옷 전체가 나오게 찍으면 더 정확해요</span>
      </div>
      <div className={styles.section}>
        <button type="button" className={styles.source} onClick={onCamera}>
          <span className={styles.sourceIcon} aria-hidden="true">📷</span>
          <span className={styles.sourceText}>
            <b>카메라로 찍기</b>
            <span>지금 옷을 바로 찍어요</span>
          </span>
          <span aria-hidden="true">›</span>
        </button>
        <button type="button" className={styles.source} onClick={onAlbum}>
          <span className={styles.sourceIcon} aria-hidden="true">🖼️</span>
          <span className={styles.sourceText}>
            <b>사진첩에서 고르기</b>
            <span>여러 장(최대 10장)을 한꺼번에 고를 수 있어요</span>
          </span>
          <span aria-hidden="true">›</span>
        </button>
        {error && <span className={styles.error} role="alert">{error}</span>}
      </div>
      <div className={styles.tip}>
        <span aria-hidden="true">🛍️</span>
        <span>
          <b>쇼핑몰 스크린샷도 넣을 수 있어요</b>
          이미 산 옷인지, 사고 싶은 옷인지 한 번만 물어볼게요. 사고 싶은 옷도 내 옷과 어울리는 코디를 보여 드려요
        </span>
      </div>
      <span className={styles.note}>옷장에는 상의 · 하의 · 아우터 · 원피스 · 신발만 넣어요 (가방 · 모자 · 액세서리 ✕)</span>
      <span className={styles.note}>사진은 이 기기 안에서만 분석하고, 옷 부분만 저장한 뒤 원본은 바로 지워요</span>
    </>
  )
}

// ── R2 옷 찾기 ─────────────────────────────────────────────────────
const QUALITY_TEXT = { blur: '사진이 흐려서', dark: '사진이 어두워서' }

export function FindStep({ photo, index, total, items, onToggle, onTap, onLasso, toolError, onRetake, onKeepLow, onRetry, onNext, nextLabel, nextDisabled }) {
  const [mode, setMode] = useState('none') // none · tap · cut
  const [path, setPath] = useState([])
  const drawing = useRef(false)
  const r = photo.result
  const multi = r?.photoType === 'multi'
  const activeMode = multi && mode === 'none' ? 'tap' : mode
  const busy = photo.status === 'busy' || photo.status === 'retry'

  const pointOf = (e) => {
    const rect = e.currentTarget.getBoundingClientRect()
    return [Math.min(1, Math.max(0, (e.clientX - rect.left) / rect.width)), Math.min(1, Math.max(0, (e.clientY - rect.top) / rect.height))]
  }
  const onDown = (e) => {
    if (activeMode === 'tap') {
      onTap(...pointOf(e))
    } else if (activeMode === 'cut') {
      drawing.current = true
      e.currentTarget.setPointerCapture?.(e.pointerId)
      setPath([pointOf(e)])
    }
  }
  const onMove = (e) => {
    if (activeMode === 'cut' && drawing.current) {
      const p = pointOf(e)
      setPath((ps) => (Math.hypot(p[0] - ps[ps.length - 1][0], p[1] - ps[ps.length - 1][1]) > 0.01 ? [...ps, p] : ps))
    }
  }
  const onUp = () => {
    if (activeMode === 'cut' && drawing.current) {
      drawing.current = false
      if (path.length >= 3) onLasso(path)
      setPath([])
      setMode('none')
    }
  }

  let title = '옷을 찾고 있어요'
  let sub = '보통 3~5초 걸려요'
  if (photo.status === 'error') [title, sub] = [photo.error.title, photo.error.text]
  else if (r) {
    const n = items.filter((i) => !i.tooSmall).length
    if (multi) [title, sub] = ['내 옷을 탭해 주세요', '여러 명이 나온 사진은 옷을 자동으로 찾지 않아요']
    else if (!items.length) [title, sub] = ['옷을 찾지 못했어요', '[직접 자르기]로 옷 둘레를 그리거나 다른 사진을 올려 주세요']
    else [title, sub] = [`옷을 ${n}벌 찾았어요`, r.photoType === 'flat' ? '테두리가 틀렸으면 [직접 자르기]로 둘레를 그려 주세요' : '옷장에 넣을 옷만 체크해 주세요']
  }
  const lowQuality = r && (r.quality.blur || r.quality.dark) && !photo.keepLow && items.length > 0
  const tip = activeMode === 'tap' ? (multi ? '내 옷을 한 벌씩 탭해 주세요. 탭하지 않은 부분은 바로 지워요' : '빠진 옷을 탭해 주세요') : activeMode === 'cut' ? '손가락으로 옷 둘레를 한 바퀴 그려 주세요' : null

  return (
    <>
      <Progress step={2} />
      {total > 1 && <span className={styles.counter}>사진 {index + 1} / {total}</span>}
      <Heading title={title} sub={sub} />
      <div className={styles.photoBox}>
        <div style={{ position: 'relative', display: 'inline-block' }}>
          <img src={photo.url} alt="올린 사진" className={styles.photo} draggable={false} />
          {r && (
            <div
              className={cx(styles.photoLayer, activeMode !== 'none' && styles.photoLayerTap)}
              style={{ inset: 0 }}
              onPointerDown={onDown}
              onPointerMove={onMove}
              onPointerUp={onUp}
              onPointerCancel={onUp}
              role={activeMode !== 'none' ? 'application' : undefined}
              aria-label={tip ?? undefined}
            >
              {multi && r.ctx.people.map((p, i) => (
                <span key={i} className={styles.personBox} style={{ left: `${Math.max(0, p.box.x0) * 100}%`, top: `${Math.max(0, p.box.y0) * 100}%`, width: `${(Math.min(1, p.box.x1) - Math.max(0, p.box.x0)) * 100}%`, height: `${(Math.min(1, p.box.y1) - Math.max(0, p.box.y0)) * 100}%` }} />
              ))}
              {items.map((it) => (
                <button
                  key={it.id}
                  type="button"
                  className={cx(styles.itemBox, !it.on && styles.itemBoxOff)}
                  style={{ left: `${it.box.l * 100}%`, top: `${it.box.t * 100}%`, width: `${it.box.w * 100}%`, height: `${it.box.h * 100}%`, pointerEvents: activeMode === 'none' ? 'auto' : 'none' }}
                  onClick={() => !it.tooSmall && onToggle(it.id)}
                  aria-pressed={it.on}
                  aria-label={`${it.type ? typeLabel(it.type) : slotLabel(it.slot) || '옷'} ${it.on ? '넣기' : '빼기'}`}
                >
                  <span className={styles.itemCheck} aria-hidden="true">{it.on ? '✓' : ''}</span>
                </button>
              ))}
              {path.length > 1 && (
                <svg viewBox="0 0 100 100" preserveAspectRatio="none" style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', pointerEvents: 'none' }}>
                  <polyline points={path.map(([x, y]) => `${x * 100},${y * 100}`).join(' ')} fill="rgba(66,78,53,.18)" stroke="#424e35" strokeWidth="0.8" strokeDasharray="2 1.4" vectorEffect="non-scaling-stroke" />
                </svg>
              )}
              {tip && <div className={styles.toolTip}>{tip}</div>}
            </div>
          )}
        </div>
        {busy && (
          <div className={styles.busy} role="status">
            <Spinner />
            {photo.status === 'retry' ? '분석 도구를 다시 받고 있어요…' : '옷을 찾고 있어요…'}
            <span>보통 3~5초 걸려요 · 사진은 이 기기 안에서만 봐요</span>
          </div>
        )}
      </div>

      {lowQuality && (
        <div className={styles.card} role="alert">
          <b className={styles.cardTitle}>{QUALITY_TEXT[r.quality.blur ? 'blur' : 'dark']} 옷 모양을 알기 어려워요</b>
          <span className={styles.cardText}>색과 종류는 찾았지만 소매 · 넥라인 · 기장은 몰라요. 다시 찍으면 아바타 옷이 더 비슷해져요</span>
          <div className={styles.actionsHalf}>
            <Button size="medium" onClick={onRetake}>{r.screenshot ? '다른 사진' : '다시 찍기'}</Button>
            <Button size="medium" variant="outline" onClick={onKeepLow}>이대로 넣기</Button>
          </div>
          <span className={styles.note}>이대로 넣으면 모르는 곳은 기본 모양으로 그리고, 나중에 고칠 수 있어요</span>
        </div>
      )}

      {r && (
        <div className={styles.section}>
          {items.length > 0 && (
            <div className={styles.chips}>
              {items.map((it) => (
                <button key={it.id} type="button" className={cx(styles.chip, it.on && styles.chipOn, it.tooSmall && styles.chipOff)} disabled={it.tooSmall} onClick={() => onToggle(it.id)} aria-pressed={it.on}>
                  {it.type ? typeLabel(it.type) : slotLabel(it.slot) || '옷'} {it.tooSmall ? '· 너무 작아요' : it.on ? '✓' : ''}
                </button>
              ))}
            </div>
          )}
          <div className={styles.chips}>
            <button type="button" className={cx(styles.chip, styles.chipTool, activeMode === 'tap' && styles.chipToolOn)} onClick={() => setMode(mode === 'tap' ? 'none' : 'tap')} aria-pressed={activeMode === 'tap'}>
              + 빠진 옷 탭해서 추가
            </button>
            <button type="button" className={cx(styles.chip, styles.chipTool, activeMode === 'cut' && styles.chipToolOn)} onClick={() => setMode(mode === 'cut' ? 'none' : 'cut')} aria-pressed={activeMode === 'cut'}>
              ✂ 직접 자르기
            </button>
          </div>
          {toolError && <span className={styles.error} role="alert">{toolError}</span>}
          {r.excluded > 0 && <span className={styles.note}>👜 가방 · 모자 · 액세서리는 옷장에 넣지 않아요</span>}
          {items.some((i) => i.tooSmall) && <span className={styles.note}>너무 작게 나온 옷은 넣을 수 없어요. 그 옷만 가까이 찍어 주세요</span>}
        </div>
      )}

      <div className={styles.actions}>
        {photo.status === 'error' && photo.error.retry && <Button onClick={onRetry}>다시 시도</Button>}
        {photo.status === 'error' && <Button variant="outline" onClick={onRetake}>다른 사진</Button>}
        {photo.status !== 'error' && (
          <Button onClick={onNext} inactive={nextDisabled || busy}>
            {nextLabel}
          </Button>
        )}
        {photo.status === 'error' && <Button variant="ghost" onClick={onNext}>{nextLabel}</Button>}
      </div>
    </>
  )
}

// ── R3 색 확인 ─────────────────────────────────────────────────────
export function ColorStep({ item, index, total, look, onChange, onNext, onSkip }) {
  const [mode, setMode] = useState('ask') // ask · fine · grid
  const c = item.color
  const outfit = previewOutfit([item])
  const typeCode = item.type ?? DEFAULT_TYPE[item.slot] ?? 'TEE'
  const pick = (cell) => {
    onChange({ ...colorFromCell(cell, 'grid'), photoHex: c.photoHex })
    setMode('fine')
  }
  const last = index + 1 >= total
  return (
    <>
      <Progress step={3} />
      {total > 1 && <span className={styles.counter}>옷 {index + 1} / {total}</span>}
      <Heading title={mode === 'grid' ? '가장 가까운 색을 골라 주세요' : '색을 확인해 주세요'} sub="아바타 옷은 실제 옷의 요약이에요. 색이 가장 중요해요" />
      <div className={styles.colorPreview}>
        <AvatarStage outfit={outfit} look={look} avatarWidth={48} width={96} height={176} radius={12} alt="고른 색을 입힌 내 아바타" />
        <div className={styles.colorNow}>
          <span>지금 색 <b>{c.name}</b></span>
          <span>{typeLabel(typeCode)} · 즉시 반영</span>
        </div>
      </div>

      {mode === 'ask' && (
        <div className={styles.ask}>
          <b className={styles.askTitle}>이 색이 맞나요?</b>
          <div className={styles.swatchPair}>
            <span className={styles.photoBit}>
              <img src={item.crop} alt="" />
              사진 속 옷
            </span>
            <GarmentIcon type={typeCode} slot={item.slot} color={c.hex} size={92} />
          </div>
          <span className={styles.note}>사진에서 뽑은 색 · {c.name}에 가까워요</span>
          <div className={styles.three}>
            <button type="button" className={cx(styles.pickButton, styles.pickButtonOn)} onClick={() => { onChange({ ...c, checked: true }); onNext() }}>맞아요</button>
            <button type="button" className={styles.pickButton} onClick={() => setMode('fine')}>조금 달라요</button>
            <button type="button" className={styles.pickButton} onClick={() => setMode('grid')}>완전히 달라요</button>
          </div>
        </div>
      )}

      {mode === 'fine' && (
        <div className={styles.ask}>
          <b className={styles.askTitle}>어느 쪽에 더 가까운가요?</b>
          <div className={styles.three}>
            {[
              [1, '더 밝게'],
              [0, '지금'],
              [-1, '더 어둡게'],
            ].map(([dir, label]) => {
              const next = dir ? stepColor(c, dir) : c
              return (
                <button key={dir} type="button" className={cx(styles.fine, dir === 0 && styles.fineOn)} disabled={dir !== 0 && !canStep(c, dir)} onClick={() => dir && onChange(next)}>
                  <GarmentIcon type={typeCode} slot={item.slot} color={next.hex} size={54} />
                  <b>{label}</b>
                  <span>{next.name}</span>
                </button>
              )
            })}
          </div>
          <span className={styles.note}>누를 때마다 그 방향으로 한 칸씩 움직여요</span>
          <button type="button" className={styles.link} onClick={() => setMode('grid')}>견본에서 다시 고르기</button>
        </div>
      )}

      {mode === 'grid' && (
        <div className={styles.ask} style={{ alignItems: 'stretch' }}>
          {PICK_GROUPS.map((g) => (
            <div key={g.label} className={styles.section} style={{ gap: 3 }}>
              <span className={styles.note}>{g.label}</span>
              <div className={styles.grid6}>
                {g.items.map((cell) => (
                  <button key={cell.name} type="button" className={cx(styles.swatch, cell.name === c.name && styles.swatchOn)} onClick={() => pick(cell)} aria-label={cell.name}>
                    <GarmentIcon type={typeCode} slot={item.slot} color={cell.hex} size={34} />
                    <span>{cell.name}</span>
                  </button>
                ))}
              </div>
            </div>
          ))}
          <span className={styles.note}>고른 뒤 더 밝게 · 더 어둡게로 맞출 수 있어요</span>
        </div>
      )}

      <div className={styles.actions}>
        {mode !== 'ask' && (
          <Button onClick={() => { onChange({ ...c, checked: true }); onNext() }}>{last ? '색 확인 끝' : '이 색으로 · 다음 옷'}</Button>
        )}
        <Button variant="ghost" onClick={onSkip}>건너뛰기 (사진 색 그대로)</Button>
      </div>
    </>
  )
}

// ── R4 요약 · 속성 확인 ────────────────────────────────────────────
function Thumb({ src, type, slot, color }) {
  return <span className={styles.thumb}>{src ? <img src={src} alt="" /> : <GarmentIcon type={type} slot={slot} color={color} size={36} />}</span>
}

// 종류 · 속성 칩(R4 [수정] · 옷장 [수정]에서 같이 쓴다). values: { key: 값 }, onPick(key, value)
export function AttrRows({ slot, type, values, onPick }) {
  const types = slot ? typesOfSlot(slot) : []
  return (
    <>
      <div className={styles.attrRow}>
        <span className={styles.attrLabel}>종류</span>
        <div className={styles.chips}>
          {(slot ? types : SLOTS.flatMap((s) => typesOfSlot(s.code))).map((t) => (
            <button key={t.code} type="button" className={cx(styles.chip, styles.chipSmall, t.code === type && styles.chipOn)} onClick={() => onPick('type', t.code)} aria-pressed={t.code === type}>
              {t.label}
            </button>
          ))}
        </div>
      </div>
      {type && attrsOfType(type).map((spec) => (
        <div key={spec.key} className={styles.attrRow}>
          <span className={styles.attrLabel}>{spec.label}</span>
          <div className={styles.chips}>
            {spec.options.map(([code, label]) => {
              const on = (values[spec.key] ?? null) === code
              return (
                <button key={code} type="button" className={cx(styles.chip, styles.chipSmall, on && styles.chipOn)} onClick={() => onPick(spec.key, code)} aria-pressed={on}>
                  {label}
                </button>
              )
            })}
          </div>
        </div>
      ))}
    </>
  )
}

function ReviewItem({ item, onChange }) {
  const [open, setOpen] = useState(false)
  const asks = asksOf(item)
  const unknown = unknownOf(item)
  const values = Object.fromEntries(Object.entries(item.attrs).map(([k, a]) => [k, valueOf(a)]))
  const needs = asks.some((q) => q.required) || !item.owner
  return (
    <div className={cx(styles.item, needs && styles.itemNeeds)}>
      <div className={styles.itemHead}>
        <Thumb src={item.crop} type={item.type} slot={item.slot} color={item.color.hex} />
        <span className={styles.itemText}>
          <span className={styles.itemType}>{slotLabel(item.slot) || '옷'}</span>
          <span className={styles.itemLine}>{summaryOf(item)}</span>
        </span>
        <button type="button" className={styles.small} onClick={() => setOpen(!open)} aria-expanded={open}>
          {open ? '접기' : '수정'}
        </button>
      </div>
      {item.screenshot && (
        <div className={cx(styles.owner, !item.owner && styles.ownerNeeds)}>
          <span>🛍️ 스크린샷이에요 · 이 옷은요?</span>
          <div className={styles.actionsHalf}>
            {[
              ['mine', '이미 있는 옷'],
              ['wish', '사고 싶은 옷'],
            ].map(([code, label]) => (
              <button key={code} type="button" className={cx(styles.chip, item.owner === code && styles.chipOn)} onClick={() => onChange({ ...item, owner: code })} aria-pressed={item.owner === code}>
                {label}
              </button>
            ))}
          </div>
        </div>
      )}
      {asks.map((q) => (
        <div key={q.key} className={styles.question}>
          <span>
            <span className={cx(styles.badge, q.required ? styles.badgeWarn : styles.badgeCheck)}>{q.required ? '꼭 골라 주세요' : '확인 필요'}</span>
            {q.text}
          </span>
          <div className={styles.chips}>
            {q.options.map(([code, label]) => (
              <button key={code} type="button" className={cx(styles.chip, styles.chipSmall)} onClick={() => onChange(answer(item, q.key, code))}>
                {label}
              </button>
            ))}
          </div>
        </div>
      ))}
      {unknown.length > 0 && !open && (
        <span className={styles.unknown}>
          <span className={cx(styles.badge, styles.badgeUnknown)}>모름</span>
          {unknown.join(' · ')} — 기본 모양으로 그려요
        </span>
      )}
      {open && (
        <AttrRows
          slot={item.slot}
          type={item.type}
          values={values}
          onPick={(key, value) => onChange(answer(item, key, value))}
        />
      )}
    </div>
  )
}

export function ReviewStep({ items, look, onChange, onSave, saving, error, blocker }) {
  const on = items.filter((i) => i.on)
  return (
    <>
      <Progress step={3} />
      <Heading title={`${on.length}벌을 확인해 주세요`} sub="확인이 필요한 곳만 물어봐요. 나머지는 나중에 옷장에서 고칠 수 있어요" />
      <div className={styles.stage}>
        <AvatarStage outfit={previewOutfit(on.filter((i) => i.owner !== 'wish'))} look={look} avatarWidth={58} width="100%" height={210} radius={14} alt="고른 옷을 입은 내 아바타" />
      </div>
      {on.map((it) => (
        <ReviewItem key={it.id} item={it} onChange={onChange} />
      ))}
      <span className={styles.note}>넣으면 원본 사진은 지우고 옷 부분만 남겨요</span>
      <div className={styles.actions}>
        {error && <span className={styles.error} role="alert">{error}</span>}
        {blocker && <span className={styles.note} style={{ textAlign: 'center' }}>{blocker}</span>}
        <Button onClick={onSave} loading={saving} inactive={Boolean(blocker)}>
          {on.length}벌 옷장에 넣기
        </Button>
      </div>
    </>
  )
}

// ── R5 겹치는 옷 ───────────────────────────────────────────────────
export function DuplicateSheet({ dup, onAdd, onDrop }) {
  const same = dup.level === 'same'
  const { item, other } = dup
  return (
    <Sheet
      title={same ? '이미 있는 옷인가요?' : '옷장에 비슷한 옷이 있어요'}
      subtitle={same ? '색과 모양이 같은 옷이 옷장에 있어요' : dup.diffs.length ? `다른 점: ${dup.diffs.join(' · ')}` : '색이 비슷한 같은 종류의 옷이에요'}
      onClose={onAdd}
      footer={
        <div className={styles.section} style={{ width: '100%' }}>
          {same ? (
            <>
              <Button onClick={onDrop}>같은 옷이에요 · 넣지 않기</Button>
              <Button variant="outline" onClick={onAdd}>다른 옷이에요 · 넣기</Button>
            </>
          ) : (
            <>
              <Button onClick={onAdd}>그래도 넣기</Button>
              <Button variant="outline" onClick={onDrop}>넣지 않기</Button>
            </>
          )}
        </div>
      }
    >
      <div className={styles.section}>
        <div className={styles.pair}>
          <div className={styles.pairCard}>
            <span className={styles.pairTag}>새로 넣을 옷</span>
            {item.crop ? <img src={item.crop} alt="" /> : <GarmentIcon type={item.type} slot={item.slot} color={item.color.hex} size={64} />}
            <b>{item.color.name} {typeLabel(item.type)}</b>
          </div>
          <div className={styles.pairCard}>
            <span className={styles.pairTag} style={{ color: 'var(--color-ink-muted)' }}>옷장에 있는 옷</span>
            {other.imageUrl ? <img src={other.imageUrl} alt="" /> : <GarmentIcon type={other.type} slot={other.slot} color={other.colorHex} size={64} />}
            <b>{other.color?.name ?? other.colorName} {typeLabel(other.type)}</b>
          </div>
        </div>
        <div className={styles.compare}>
          {dup.rows.map((r) => (
            <div key={r.label} className={styles.compareRow}>
              <span>{r.label}</span>
              <span>{r.a}</span>
              <span>{r.b}</span>
              <span className={styles.compareMark} style={{ color: r.m === '≠' ? 'var(--color-error-text)' : r.m === '?' ? 'var(--color-ink-disabled)' : 'var(--color-olive)' }}>{r.m}</span>
            </div>
          ))}
        </div>
        <span className={styles.note}>“?”는 아직 모르는 값이라 비교하지 않았어요</span>
      </div>
    </Sheet>
  )
}
