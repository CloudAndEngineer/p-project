import { useRef, useState } from 'react'
import { PICK_GROUPS, attrsOfType, slotLabel, typeLabel } from '../../../shared/model/garments.js'
import { logEvent } from '../../../shared/api/eventLog.js'
import { DEFAULT_TYPE, previewOutfit } from '../model/preview.js'
import { BIG_KINDS, HINT_BIGS, HINT_SLOT, groupChoice, groupsOfSlot, hasHint, kindOfType, pickBig, pickGroup, pickType } from '../model/kinds.js'
import { AvatarStage } from '../../../shared/ui/AvatarStage.jsx'
import { Button } from '../../../shared/ui/Button.jsx'
import { Sheet } from '../../../shared/ui/Sheet.jsx'
import { Spinner } from '../../../shared/ui/Spinner.jsx'
import { ASK_REASON, FORMALITY, SEASONS, answer, canStep, colorFromCell, editValues, pendingOf, questionsOf, setFormality, setSeason, stepColor, summaryAttrs, unknownOf } from '../model/draft.js'
import { TabIcon } from '../../../shared/ui/TabBar.jsx'
import { GarmentPhotoSample } from '../../../shared/ui/GarmentPhotoSample.jsx'
import { GarmentIcon } from './GarmentIcon.jsx'
import styles from './wardrobe.module.css'

const cx = (...c) => c.filter(Boolean).join(' ')
const kindName = (it) => slotLabel(it.slot) || (it.type ? typeLabel(it.type) : '옷')

// 사진으로 넣기 진행 표시(R1~R4). R5는 저장할 때 뜨는 시트라 칸이 없다.
export function Progress({ step }) {
  const labels = ['① 사진', '② 옷 찾기', '③ 색', '④ 확인']
  return (
    <ol className={styles.progress} style={{ gridTemplateColumns: 'repeat(4, 1fr)' }} aria-label={`4단계 중 ${step}단계`}>
      {labels.map((l, i) => (
        <li key={l} className={cx(styles.progressStep, i + 1 < step && styles.progressDone, i + 1 === step && styles.progressCurrent)} aria-current={i + 1 === step ? 'step' : undefined}>
          {l}
        </li>
      ))}
    </ol>
  )
}

export function Heading({ title, sub, aside }) {
  return (
    <div className={cx(styles.heading, aside && styles.headingAside)}>
      <span className={styles.headingText}>
        <h1 className={styles.title}>{title}</h1>
        {sub && <span className={styles.sub}>{sub}</span>}
      </span>
      {aside}
    </div>
  )
}

// ── R1 등록 방법(wardrobe.md 1-1 R1) ─────────────────────────────────
export function SourceCard({ icon, title, desc, badge, onClick }) {
  return (
    <button type="button" className={styles.source} onClick={onClick}>
      <span className={styles.sourceIcon} aria-hidden="true"><TabIcon name={icon} size={22} /></span>
      <span className={styles.sourceText}>
        <b>{title}{badge && <span className={cx(styles.badge, styles.badgeNew, styles.badgeInline)}>{badge}</span>}</b>
        <span>{desc}</span>
      </span>
      <span className={styles.sourceChev} aria-hidden="true">›</span>
    </button>
  )
}

// photoFor: 옷장의 [사진 추가]에서 왔을 때 그 옷 { garmentId, title }
export function PickStep({ onUpload, error, maxPhotos = 10, photoFor }) {
  return (
    <>
      <Progress step={1} />
      <Heading title={photoFor ? '사진을 골라 주세요' : '옷 사진을 골라 주세요'} sub="한 장에 여러 벌이 있어도 한 벌씩 찾아 줘요" />
      {photoFor && <span className={styles.photoFor} role="status">‘{photoFor.title}’ 사진을 찍거나 골라 주세요. 색 · 모양이 사진대로 바뀌어요</span>}
      <div className={styles.section} role="group" aria-label="사진 고르기">
        {/* 버튼 하나로 연다. 고르는 방법(사진 찍기 · 앨범 · 파일)은 기기가 보여 준다: PC는 파일 선택, 휴대폰은 카메라 · 사진첩 메뉴 */}
        <SourceCard icon="camera" title="사진 업로드" desc={photoFor ? '옷을 찍거나 저장한 사진을 골라요' : `옷을 찍거나 저장한 사진을 골라요 (최대 ${maxPhotos}장)`} onClick={onUpload} />
        {error && <span className={styles.error} role="alert">{error}</span>}
      </div>

      <div className={styles.footNotes}>
        <div className={styles.footCard}>
          <span className={styles.footNo}><span aria-hidden="true">✕</span> 가방 · 모자 · 액세서리는 넣을 수 없어요</span>
          <span className={styles.footTip}><span aria-hidden="true">✓</span> 겉옷은 벗고 따로 찍으면 더 정확해요</span>
          <span className={styles.footLock}><span aria-hidden="true">🔒</span> 사진 분석은 이 기기에서 해요. 잘라 낸 옷 사진만 서버에 저장하고 원본은 지워요</span>
        </div>
      </div>
    </>
  )
}

// ── R2 옷 찾기 ─────────────────────────────────────────────────────
const QUALITY_TEXT = { blur: '사진이 흐려서', dark: '사진이 어두워서' }

// retakeAsk: 다시 찍기 시트를 보일지(형태 절반 이상 모름 + 품질 표시, wardrobe.md 1-4). 부모가 판단한다.
export function FindStep({ photo, index, total, items, strip, onToggle, onTap, onLasso, toolError, retakeAsk, onRetake, onKeepLow, onRetry, onNext, nextLabel, nextDisabled }) {
  const [mode, setMode] = useState('none') // none · tap · cut
  const [path, setPath] = useState([])
  const drawing = useRef(false)
  const r = photo.result
  const multi = r?.photoType === 'multi'
  const manual = r?.photoType === 'manual'
  const activeMode = multi && mode === 'none' ? 'tap' : mode
  const busy = ['queued', 'busy', 'retry'].includes(photo.status)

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
    else if (manual && !items.length) [title, sub] = ['옷을 직접 잘라 주세요', '자동으로 찾지 못했어요. 사진에서 옷 둘레를 그리면 등록할 수 있어요.']
    else if (!items.length) [title, sub] = ['옷을 찾지 못했어요', '[직접 자르기]로 옷 둘레를 그리거나 다른 사진을 올려 주세요']
    else [title, sub] = [`옷을 ${n}벌 찾았어요`, r.photoType === 'flat' ? '테두리가 틀렸으면 [직접 자르기]로 둘레를 그려 주세요' : '옷장에 넣을 옷만 체크해 주세요']
  }
  const tip = activeMode === 'tap' ? (multi ? '내 옷을 한 벌씩 탭해 주세요. 탭하지 않은 부분은 바로 지워요' : '빠진 옷을 탭해 주세요') : activeMode === 'cut' ? '손가락으로 옷 둘레를 한 바퀴 그려 주세요' : null

  return (
    <>
      <Progress step={2} />
      {strip}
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
            {photo.status === 'retry' ? '분석 도구를 다시 받고 있어요…' : photo.status === 'queued' ? '앞 사진을 분석하고 있어요…' : '옷을 찾고 있어요…'}
            <span>보통 3~5초 걸려요 · 사진은 이 기기 안에서만 봐요</span>
          </div>
        )}
      </div>

      {retakeAsk && (
        <div className={styles.card} role="alert">
          <b className={styles.cardTitle}>{QUALITY_TEXT[r.quality.blur ? 'blur' : 'dark']} 옷 모양을 알기 어려워요</b>
          <span className={styles.cardText}>색과 종류는 찾았지만 모양은 절반 넘게 몰라요. 다시 찍으면 아바타 옷이 더 비슷해져요</span>
          <div className={styles.actionsHalf}>
            <Button size="medium" onClick={onRetake}>{r.screenshot ? '다른 사진' : '다시 찍기'}</Button>
            <Button size="medium" variant="outline" onClick={onKeepLow}>이대로 넣기</Button>
          </div>
          <span className={styles.note}>이대로 넣으면 모르는 곳은 기본 모양으로 그리고, 나중에 고칠 수 있어요</span>
        </div>
      )}

      {r && (
        <div className={styles.section}>
          <div className={styles.chips}>
            {!manual && <button type="button" className={cx(styles.chip, styles.chipTool, activeMode === 'tap' && styles.chipToolOn)} onClick={() => setMode(mode === 'tap' ? 'none' : 'tap')} aria-pressed={activeMode === 'tap'}>
              + 빠진 옷 탭해서 추가
            </button>}
            <button type="button" className={cx(styles.chip, styles.chipTool, activeMode === 'cut' && styles.chipToolOn)} onClick={() => setMode(mode === 'cut' ? 'none' : 'cut')} aria-pressed={activeMode === 'cut'}>
              ✂ 직접 자르기
            </button>
          </div>
          {toolError && <span className={styles.error} role="alert">{toolError}</span>}
          {r.excluded > 0 && <span className={styles.note}>👜 가방 · 모자 · 액세서리는 옷장에 넣지 않아요</span>}
          {items.some((i) => i.slot === 'TOP') && <span className={styles.note}>겉옷은 벗고 따로 찍으면 더 정확해요</span>}
          {items.some((i) => i.tooSmall) && <span className={styles.note}>너무 작게 나온 옷은 넣을 수 없어요. 그 옷만 가까이 찍어 주세요</span>}
          <span className={styles.note}>옷 인식이 잘 안 된다면, 고화질의 사진을 첨부해 주세요</span>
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

// R2를 이어 하기로 다시 열었을 때: 원본 사진은 저장하지 않으므로(wardrobe.md 1-17) 잘라 낸 옷만 보여 주고 체크를 고친다.
export function FoundList({ items, onToggle, onNext, nextLabel, toolError }) {
  return (
    <>
      <Progress step={2} />
      <Heading title={`찾은 옷 ${items.length}벌`} sub="원본 사진은 지웠어요. 잘라 둔 옷 중에서 넣을 옷만 체크해 주세요" />
      <ul className={styles.closetGrid}>
        {items.map((it) => (
          <li key={it.id}>
            <button type="button" className={cx(styles.closetCard, it.on && styles.closetCardOn)} onClick={() => onToggle(it.id)} aria-pressed={it.on} disabled={it.tooSmall}>
              <span className={styles.closetImage}>
                {it.crop ? <img src={it.crop} alt="" /> : <GarmentIcon type={it.type} slot={it.slot} color={it.color.hex} size={56} />}
                <span className={cx(styles.badge, it.on ? styles.badgeNew : styles.badgeUnknown, styles.cornerLeft)}>{it.on ? '✓ 넣기' : '빼기'}</span>
              </span>
              <span className={styles.closetName}>{kindName(it)}</span>
            </button>
          </li>
        ))}
      </ul>
      {toolError && <span className={styles.error} role="alert">{toolError}</span>}
      <div className={styles.actions}>
        <Button onClick={onNext} inactive={!items.some((i) => i.on)}>{nextLabel}</Button>
      </div>
    </>
  )
}

// ── R3 색 확인(wardrobe.md 1-1 R3 · 1-9) ─────────────────────────────
// items: 체크한 옷 전부(찾은 옷 줄), index: 지금 옷. onOk: ① [맞아요], onConfirm: ②③에서 [이 색으로], onUnsure: 잘 모르겠어요,
// onAllSame: 이 옷과 나머지도 사진 색 그대로, onJump(i): 찾은 옷 줄에서 다른 옷으로
export function ColorStep({ item, items, index, onChange, onOk, onConfirm, onUnsure, onAllSame, onJump }) {
  const [mode, setMode] = useState('ask') // ask · fine · grid
  const c = item.color
  const typeCode = item.type ?? DEFAULT_TYPE[item.slot] ?? 'TEE'
  const pick = (cell) => {
    logEvent('color_selected', { color: cell.name })
    onChange({ ...colorFromCell(cell, 'grid'), photoHex: c.photoHex })
    setMode('fine')
  }
  const step = (dir) => {
    logEvent('color_step_changed', { dir: dir > 0 ? 'lighter' : 'darker' })
    onChange(stepColor(c, dir))
  }
  const last = index + 1 >= items.length
  const rest = items.filter((it, i) => i !== index && !it.color.checked)
  const restText = rest.length > 2 ? `나머지 ${rest.length}벌` : rest.map((r) => `${kindName(r)}(${r.color.name})`).join(' · ')
  return (
    <>
      <Progress step={3} />
      <div className={styles.ask}>
        <b className={styles.askTitle}>이 {kindName(item)}, 이 색이 맞나요?</b>
        {items.length > 1 && (
          <div className={styles.foundRow} role="group" aria-label="찾은 옷">
            {items.map((it, i) => (
              <button key={it.id} type="button" className={cx(styles.foundChip, i === index && styles.foundChipOn)} onClick={() => i !== index && onJump(i)} aria-current={i === index ? 'step' : undefined}>
                <span className={styles.dot} style={{ background: it.color.hex }} aria-hidden="true" />
                {kindName(it)}
                <span className={styles.foundState}>{i === index ? '확인 중' : it.color.checked ? '✓' : '다음 차례'}</span>
              </button>
            ))}
          </div>
        )}
        <div className={styles.colorTrio}>
          <span className={styles.trioCell}>
            <span className={styles.trioImage}>{item.crop ? <img src={item.crop} alt="" /> : <GarmentIcon type={typeCode} slot={item.slot} color={c.photoHex ?? c.hex} size={70} />}</span>
            사진 속 옷
          </span>
          <span className={styles.trioCell}>
            <span className={styles.trioImage}><GarmentIcon type={typeCode} slot={item.slot} color={c.hex} size={74} /></span>
            이 색으로 저장 · <b>{c.name}</b>
          </span>
        </div>

        {mode === 'ask' && (
          <>
            <div className={styles.three}>
              <button type="button" className={cx(styles.pickButton, styles.pickButtonOn)} onClick={onOk}>맞아요</button>
              <button type="button" className={styles.pickButton} onClick={() => { logEvent('color_check_answered', { answer: 'slight', n: items.length }); setMode('fine') }}>조금 달라요</button>
              <button type="button" className={styles.pickButton} onClick={() => { logEvent('color_check_answered', { answer: 'wrong', n: items.length }); setMode('grid') }}>완전히 달라요</button>
            </div>
            {rest.length > 0 && (
              <button type="button" className={styles.allSame} onClick={onAllSame}>
                이 옷과 {restText}도 모두 사진 색 그대로 맞아요
              </button>
            )}
            <button type="button" className={styles.link} onClick={onUnsure}>잘 모르겠어요 · 사진 색으로 둘게요</button>
          </>
        )}

        {mode === 'fine' && (
          <>
            <span className={styles.sectionTitle}>어느 쪽에 더 가까운가요?</span>
            <div className={styles.three}>
              {[
                [1, '더 밝게'],
                [0, '지금'],
                [-1, '더 어둡게'],
              ].map(([dir, label]) => {
                const next = dir ? stepColor(c, dir) : c
                return (
                  <button key={dir} type="button" className={cx(styles.fine, dir === 0 && styles.fineOn)} disabled={dir !== 0 && !canStep(c, dir)} onClick={() => dir && step(dir)}>
                    <GarmentIcon type={typeCode} slot={item.slot} color={next.hex} size={54} />
                    <b>{label}</b>
                    <span>{next.name}</span>
                  </button>
                )
              })}
            </div>
            <span className={styles.note}>누를 때마다 그 방향으로 한 칸씩 움직여요</span>
            <button type="button" className={styles.link} onClick={() => setMode('grid')}>견본에서 다시 고르기</button>
          </>
        )}

        {mode === 'grid' && (
          <div className={styles.section} style={{ alignSelf: 'stretch' }}>
            <span className={styles.sectionTitle}>가장 가까운 색을 골라 주세요</span>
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
      </div>

      {/* 아래 고정 버튼은 ② · ③에서만(2026-12-13 다시 짬) */}
      {mode !== 'ask' && (
        <div className={cx(styles.actionsRow, styles.stickyFoot)}>
          <Button variant="outline" onClick={() => setMode('ask')}>이전</Button>
          <Button onClick={onConfirm}>{last ? '이 색으로 · 확인 끝' : '이 색으로 · 다음 옷'}</Button>
        </div>
      )}
    </>
  )
}

// ── R4 요약 · 속성 확인 ────────────────────────────────────────────
function Thumb({ src, type, slot, color }) {
  return <span className={styles.thumb}>{src ? <img src={src} alt="" /> : <GarmentIcon type={type} slot={slot} color={color} size={36} />}</span>
}

// 종류 고르기 칸(등록 질문 · 등록 [수정] · 옷장 [수정]이 같이 쓴다, 2026-12-19 제안).
// 늘 노란 칸 하나로 따로 보이고, 왼쪽 위에 [꼭 골라 주세요]가 있다. 한 화면에 한 단계만 보이고, 고르면 다음 화면으로 넘어간다:
// ① 큰 종류(상의 · 하의 · 원피스 · 아우터 · 신발) → ② 작은 종류(예: 티셔츠 · 셔츠 · 니트 · 후드) → ③ 세부 종류(예: 반팔 · 긴팔).
// 고를 것이 하나뿐인 단계는 건너뛴다(신발 · 아우터 · 원피스는 ①에서 바로 ③, 니트 · 후드는 ②에서 바로 정해진다).
// value: { slot, group, type }. onChange(다음 value) — type이 있으면 종류가 정해진 것이다.
// hint: 사진에서 찾은 구간. 상의면 ①을 상의 · 원피스 · 아우터만, 하의면 ②부터, 신발이면 ③부터 보여 준다(kinds.HINT_*).
// [다른 종류예요 · 전체 보기]를 누르면 큰 종류 5개부터 다시 고른다.
export function KindPicker({ value, hint = null, onChange, noBack = false }) {
  const [all, setAll] = useState(!hasHint(hint))
  const slot = value.slot ?? (!all ? HINT_SLOT[hint] ?? null : null)
  const groups = slot ? groupsOfSlot(slot) : []
  const group = value.group ?? (groups.length === 1 ? groups[0].code : null)
  const choice = groupChoice(group)
  let title, reason, options, onPick, back = null
  if (!slot) {
    const bigs = all ? BIG_KINDS : BIG_KINDS.filter((b) => HINT_BIGS[hint]?.includes(b.code))
    title = '어떤 옷인가요?'
    reason = '큰 종류를 고르면 그 안의 종류를 이어서 골라요'
    options = bigs.map((b) => [b.code, b.label])
    onPick = (code) => onChange(pickBig(code))
  } else if (!group) {
    title = `어떤 ${slotLabel(slot)}인가요?`
    reason = '고르면 세부 종류로 넘어가요'
    options = groups.map((g) => [g.code, g.label])
    onPick = (code) => onChange(pickGroup(code))
    if (value.slot) back = () => onChange({ slot: null, group: null, type: null })
  } else {
    title = `어떤 ${choice.label}인가요?`
    reason = '세부 종류까지 골라야 넣을 수 있어요'
    options = choice.variants.map((v) => [v.code, v.label])
    onPick = (code) => onChange(pickType(code))
    if (groups.length > 1) back = () => onChange({ slot: value.slot, group: null, type: null })
    else if (value.slot) back = () => onChange({ slot: null, group: null, type: null })
  }
  return (
    <div className={styles.question}>
      <span>
        <span className={cx(styles.badge, styles.badgeWarn)}>꼭 골라 주세요</span>
        {title}
      </span>
      <span className={styles.reason}>{reason}</span>
      <div className={styles.chips}>
        {options.map(([code, label]) => (
          <button key={code} type="button" className={cx(styles.chip, styles.chipSmall)} onClick={() => onPick(code)}>
            {label}
          </button>
        ))}
      </div>
      {((back && !noBack) || !all) && (
        <span className={styles.kindLinks}>
          {back && !noBack && <button type="button" className={styles.kindLink} onClick={back}>← 이전으로</button>}
          {!all && (
            <button type="button" className={styles.kindLink} onClick={() => { setAll(true); onChange({ slot: null, group: null, type: null }) }}>
              다른 종류예요 · 전체 보기
            </button>
          )}
        </span>
      )}
    </div>
  )
}

// 종류 · 속성 칩(R4 [수정] · 옷장 [수정]에서 같이 쓴다). values: { key: 값 }, onPick(key, value), exclude: 보이지 않을 key(답을 기다리는 속성)
// 종류는 있는 단계만큼 줄로 다 보인다: 큰 종류 · 작은 종류(상의 · 하의만) · 세부 종류(고를 것이 둘 이상일 때만). 칩은 다시 눌러도 꺼지지 않는다.
// 한 줄을 바꾸면 그 줄과 위 줄은 그대로 두고, 그 아래 단계만 노란 종류 고르기 칸(KindPicker, [꼭 골라 주세요])으로 고른다.
// 세부 종류를 바꾸면 더 고를 것이 없어 바로 정해진다(2026-12-19 제안).
// kind: { slot, group, type }(없으면 type에서 채운다), onKind(다음 kind). kind.type이 없으면 고르는 중이다.
export function AttrRows({ type, kind, onKind, values, onPick, exclude = [] }) {
  const k = kind ?? kindOfType(type)
  const groups = k.slot ? groupsOfSlot(k.slot) : []
  const group = k.group ?? (groups.length === 1 ? groups[0].code : null)
  const choice = groupChoice(group)
  const kindRow = (label, list, selected, pick) => (
    <div className={styles.attrRow}>
      <span className={styles.attrLabel}>{label}</span>
      <div className={styles.chips}>
        {list.map(([code, text]) => (
          <button key={code} type="button" className={cx(styles.chip, styles.chipSmall, code === selected && styles.chipOn)} onClick={() => code !== selected && pick(code)} aria-pressed={code === selected}>
            {text}
          </button>
        ))}
      </div>
    </div>
  )
  // 아직 고르지 않은 첫 단계부터는 노란 칸 하나로 고른다
  const box = <KindPicker value={{ ...k, group }} onChange={onKind} noBack />
  return (
    <>
      {!exclude.includes('type') && onKind && (
        <>
          {kindRow('큰 종류', BIG_KINDS.map((b) => [b.code, b.label]), k.slot, (code) => onKind(pickBig(code)))}
          {k.slot && groups.length > 1 && (group ? kindRow('작은 종류', groups.map((g) => [g.code, g.label]), group, (code) => onKind(pickGroup(code))) : box)}
          {choice && choice.variants.length > 1 && (k.type ? kindRow('세부 종류', choice.variants.map((v) => [v.code, v.label]), k.type, (code) => onKind(pickType(code))) : box)}
          {!k.slot && box}
        </>
      )}
      {type && attrsOfType(type).filter((spec) => !exclude.includes(spec.key)).map((spec) => (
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

// 사진마다 분석 상태(여러 장일 때)
const PHOTO_STATUS = { queued: '대기', busy: '분석 중', retry: '분석 중', done: '완료', error: '실패' }
export function PhotoStrip({ photos, current, onPick }) {
  if (photos.length < 2) return null
  return (
    <div className={styles.strip} aria-label="사진별 분석 상태">
      {photos.map((p, i) => (
        <button key={p.id} type="button" className={cx(styles.stripItem, i === current && styles.stripOn)} onClick={() => onPick(i)} aria-current={i === current ? 'true' : undefined}>
          <img src={p.url} alt={`사진 ${i + 1}`} />
          <span className={cx(styles.stripTag, styles[`strip_${p.status}`])}>{PHOTO_STATUS[p.status]}</span>
        </button>
      ))}
    </div>
  )
}

function ReviewItem({ item, onChange, onColorJump, chooseDestination }) {
  const [open, setOpen] = useState(false)
  const questions = questionsOf(item)
  const pending = questions.filter((q) => !q.answered)
  const unknown = unknownOf(item)
  const saved = Boolean(item.savedId)
  const needs = !saved && pending.some((q) => q.required)
  const seasons = SEASONS.filter((s) => item.seasons.includes(s.code)).map((s) => s.label).join('·')
  const typeAsked = questions.some((q) => q.key === 'type' && q.answered)
  const reply = (key, value, q) => {
    const k = q.answerKey ?? key
    logEvent('garment_attr_confirmed', { attr: k, ai: q.options[0][0], user: value })
    onChange(answer(item, k, value))
  }
  // 종류 고르기 한 단계(KindPicker). 세부 종류까지 정해지면 기록을 남기고, 질문 칸에서 골랐으면 바로 전체 속성(수정) 칸을 연다
  const kindValue = item.typeUser && item.type ? kindOfType(item.type) : { slot: item.kindSlot ?? null, group: item.group ?? null, type: null }
  const pickKind = (next, from) => {
    if (next.type) logEvent(from === 'ask' ? 'garment_attr_confirmed' : 'garment_attr_edited', from === 'ask' ? { attr: 'type', ai: item.aiType ?? null, user: next.type } : { attr: 'type' })
    onChange(answer(item, 'kind', next))
    if (next.type && from === 'ask') setOpen(true)
  }
  return (
    <div className={cx(styles.item, needs && styles.itemNeeds, item.saveFailed && styles.itemFailed)}>
      <div className={styles.itemHead}>
        <Thumb src={item.crop} type={item.type} slot={item.slot} color={item.color.hex} />
        <span className={styles.itemText}>
          <span className={styles.itemType}>
            {slotLabel(item.slot) || '옷'}
            {saved && <span className={cx(styles.badge, styles.badgeNew)}>✓ 넣었어요</span>}
            {item.saveFailed && <span className={cx(styles.badge, styles.badgeWarn)}>! 저장 실패</span>}
          </span>
          <span className={styles.itemLine}>
            <button type="button" className={styles.colorJump} onClick={() => onColorJump(item.id)} disabled={saved} aria-label={`${item.color.name} · 색 다시 확인하기`}>
              <span className={styles.dot} style={{ background: item.color.hex }} aria-hidden="true" />
              {item.color.name}
            </button>
            {' '}{item.type ? typeLabel(item.type) : '옷'}{typeAsked && ' ✓'}
            {summaryAttrs(item).map((p) => ` · ${p.label}${p.checked ? ' ✓' : ''}`).join('')}
          </span>
          <span className={styles.itemLine}>{[seasons || '계절 없음', item.formality ? FORMALITY[item.formality] : null].filter(Boolean).join(' · ')}</span>
        </span>
        {!saved && (
          <button type="button" className={styles.small} onClick={() => setOpen(!open)} aria-expanded={open}>
            {open ? '접기' : '수정'}
          </button>
        )}
      </div>
      {chooseDestination && !saved && (
        <label className={styles.destination}>
          저장 위치
          <select value={item.owner ?? 'mine'} onChange={(event) => onChange({ ...item, owner: event.target.value })}>
            <option value="mine">내 옷</option>
            <option value="wish">갖고 싶은 옷</option>
          </select>
        </label>
      )}
      {!saved && pending.map((q) => q.key === 'type' && q.required ? (
        // 꼭 고르는 종류: 전체 속성 칸이 열려 있으면 그 칸의 종류 줄에서 고른다(같은 칩을 두 번 그리지 않는다)
        !open && <KindPicker key={q.key} value={kindValue} hint={item.hintSlot ?? null} onChange={(next) => pickKind(next, 'ask')} />
      ) : (
        <div key={q.key} className={styles.question}>
          <span>
            <span className={cx(styles.badge, q.required ? styles.badgeWarn : styles.badgeCheck)}>{q.required ? '꼭 골라 주세요' : '확인 필요'}</span>
            {q.text}
          </span>
          {ASK_REASON[q.key] && <span className={styles.reason}>{ASK_REASON[q.key]}</span>}
          <div className={styles.chips}>
            {q.options.map(([code, label]) => (
              <button key={code} type="button" className={cx(styles.chip, styles.chipSmall)} onClick={() => reply(q.key, code, q)}>
                {label}
              </button>
            ))}
          </div>
        </div>
      ))}
      {unknown.length > 0 && !open && !saved && (
        <span className={styles.unknown}>
          <span className={cx(styles.badge, styles.badgeUnknown)}>모름</span>
          {unknown.join(' · ')} — 기본 모양으로 그려요
        </span>
      )}
      {open && !saved && (
        <>
          <AttrRows
            type={item.type}
            kind={kindValue}
            onKind={(next) => pickKind(next, 'edit')}
            values={editValues(item)}
            exclude={pending.map((q) => q.key).filter((k) => k !== 'type')}
            onPick={(key, value) => {
              logEvent('garment_attr_edited', { attr: key })
              onChange(answer(item, key, value))
            }}
          />
          <SeasonFormalityRows
            seasons={item.seasons}
            formality={item.formality}
            onSeason={(code) => onChange(setSeason(item, code))}
            onFormality={(n) => onChange(setFormality(item, n))}
          />
          <span className={styles.note}>색은 요약 줄의 색 이름을 눌러 고칠 수 있어요</span>
        </>
      )}
    </div>
  )
}

// 계절 · 격식 줄: 등록 확인(R4)과 옷장 옷 상세 [수정]이 같이 쓴다
export function SeasonFormalityRows({ seasons = [], formality, onSeason, onFormality }) {
  return (
    <>
      <div className={styles.attrRow}>
        <span className={styles.attrLabel}>계절</span>
        <div className={styles.chips}>
          {SEASONS.map((s) => {
            const on = seasons.includes(s.code)
            return (
              <button key={s.code} type="button" className={cx(styles.chip, styles.chipSmall, on && styles.chipOn)} onClick={() => onSeason(s.code)} aria-pressed={on}>
                {on && '✓ '}{s.label}
              </button>
            )
          })}
        </div>
      </div>
      <div className={styles.attrRow}>
        <span className={styles.attrLabel}>격식</span>
        <div className={styles.attrBody}>
          <div className={styles.chips}>
            {[1, 2, 3, 4, 5].map((n) => {
              const on = formality === n
              return (
                <button key={n} type="button" className={cx(styles.chip, styles.chipSmall, on && styles.chipOn)} onClick={() => onFormality(n)} aria-pressed={on}>
                  {FORMALITY[n]}
                </button>
              )
            })}
          </div>
          {/* 줄을 항상 두어 칩을 고를 때 화면이 밀리지 않게 한다 */}
          <span className={styles.note}>{formality ? FORMALITY_PLACE[formality] : '칩을 고르면 어울리는 자리를 보여 드려요'}</span>
        </div>
      </div>
    </>
  )
}

// 격식 칩 아래에 보여 주는 어울리는 자리(화면 설명만, 규칙은 격식 숫자 그대로)
const FORMALITY_PLACE = {
  1: '운동 · 집 · 여행에 어울려요',
  2: '동네 외출 · 수업에 어울려요',
  3: '데이트 · 가벼운 모임에 어울려요',
  4: '발표 · 면접 · 하객 자리에 어울려요',
  5: '정장이 필요한 자리에 어울려요',
}

// R4(wardrobe.md 1-1 R4). result: { saved, failed } — 일부만 저장됐을 때. saveLabel: 부모가 정한 저장 버튼 이름
export function ReviewStep({ items, look, onChange, onColorJump, onSave, saveLabel, saving, error, blocker, result, onFinish, chooseDestination }) {
  const on = items.filter((i) => i.on)
  const mine = on.filter((i) => i.owner !== 'wish')
  const wish = on.filter((i) => i.owner === 'wish')
  const left = on.filter((i) => !i.savedId)
  const optional = left.reduce((n, i) => n + pendingOf(i).filter((q) => !q.required).length, 0)
  const partial = result && result.saved > 0 && result.failed > 0
  const list = (xs) => xs.map((it) => <ReviewItem key={it.id} item={it} onChange={onChange} onColorJump={onColorJump} chooseDestination={chooseDestination} />)
  return (
    <>
      <Progress step={4} />
      <Heading
        title={`${on.length}벌을 확인해 주세요`}
        sub={
          <>
            답하지 않아도 넣을 수 있어요
            {optional > 0 && <span className={cx(styles.badge, styles.badgeCheck, styles.badgeInline)}>확인할 것 {optional}개</span>}
          </>
        }
        aside={mine.length > 0 ? <AvatarStage outfit={previewOutfit(mine)} look={look} avatarWidth={34} width={64} height={96} radius={10} alt="고른 옷을 입은 내 아바타" /> : null}
      />
      {list(mine)}
      {wish.length > 0 && (
        <div className={styles.section}>
          <span className={styles.sectionTitle}>갖고 싶은 옷 {wish.length}벌</span>
          <span className={styles.note}>갖고 싶은 옷은 코디 추천에 쓰지 않아요.</span>
          {list(wish)}
        </div>
      )}
      <span className={styles.note}>저장하면 원본 사진은 지워요</span>
      <div className={styles.actions}>
        {partial && (
          <span className={styles.error} role="alert">
            {result.saved}벌은 넣었고 {result.failed}벌은 넣지 못했어요. 실패한 옷만 다시 넣을 수 있어요
          </span>
        )}
        {error && !partial && <span className={styles.error} role="alert">{error}</span>}
        {blocker && <span className={styles.note} style={{ textAlign: 'center' }}>{blocker}</span>}
        {!blocker && optional > 0 && <span className={styles.note} style={{ textAlign: 'center' }}>답 안 한 {optional}개는 ‘모름’으로 넣어요</span>}
        <Button onClick={onSave} loading={saving} inactive={Boolean(blocker)}>
          {partial ? `실패한 ${left.length}벌 다시 넣기` : saveLabel}
        </Button>
        {partial && <Button variant="ghost" onClick={onFinish}>넣은 {result.saved}벌만 두고 끝내기</Button>}
      </div>
    </>
  )
}

// ── R5 겹치는 옷(wardrobe.md 1-11) ───────────────────────────────────
// dup.kind: dup(옷장과 겹침) · wish(내 옷을 넣는데 갖고 싶은 옷과 거의 같음)
export function DuplicateSheet({ dup, onAdd, onDrop, onMove, moving }) {
  const [detail, setDetail] = useState(false)
  const same = dup.level === 'same'
  const wishMatch = dup.kind === 'wish'
  const { item, other } = dup
  const title = wishMatch ? '갖고 싶은 옷에 있던 옷이에요 · 샀나요?' : same ? '이미 있는 옷인가요?' : '옷장에 비슷한 옷이 있어요'
  const subtitle = wishMatch ? '옮기면 갖고 싶은 옷에서 빠지고, 사진 · 색은 이번 사진으로 바뀌어요' : item.owner === 'wish' ? '살지 고를 때 참고해 주세요' : null
  return (
    <Sheet
      title={title}
      subtitle={subtitle}
      onClose={onAdd}
      footer={
        <div className={styles.section} style={{ width: '100%' }}>
          {wishMatch ? (
            <>
              <Button onClick={onMove} loading={moving}>옮기기 · 실물 사진으로 바꾸기</Button>
              <Button variant="outline" onClick={onAdd}>다른 옷이에요</Button>
            </>
          ) : same ? (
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
            <span className={styles.pairTag}>이번 사진</span>
            {item.crop ? <img src={item.crop} alt="" /> : <span className={styles.pairSample}><GarmentPhotoSample type={item.type} slot={item.slot} color={item.color.hex} /></span>}
            <b>{item.color.name} {typeLabel(item.type)}</b>
          </div>
          <div className={styles.pairCard}>
            <span className={styles.pairTag} style={{ color: 'var(--color-ink-muted)' }}>{wishMatch ? '갖고 싶은 옷' : '옷장에 있는 옷'}</span>
            {other.imageUrl ? <img src={other.imageUrl} alt="" /> : other.entry === 'QUICK'
              ? <span className={styles.pairSample}><GarmentPhotoSample type={other.type} slot={other.slot} color={other.colorHex} /></span>
              : <GarmentIcon color={other.colorHex} size={64} />}
            <b>{other.color?.name ?? other.colorName} {typeLabel(other.type)}</b>
          </div>
        </div>
        {dup.sames.length > 0 && (
          <div className={styles.chips} aria-label="같은 점">
            <span className={styles.chipCaption}>같은 점</span>
            {dup.sames.map((s) => <span key={s} className={cx(styles.chip, styles.chipSmall, styles.chipSame)}>{s}</span>)}
          </div>
        )}
        {dup.diffs.length > 0 && (
          <div className={styles.chips} aria-label="다른 점">
            <span className={styles.chipCaption}>다른 점</span>
            {dup.diffs.map((s) => <span key={s} className={cx(styles.chip, styles.chipSmall, styles.chipDiff)}>{s}</span>)}
          </div>
        )}
        <button type="button" className={styles.link} onClick={() => setDetail(!detail)} aria-expanded={detail}>
          {detail ? '자세히 비교 ▴' : '자세히 비교 ▾'}
        </button>
        {detail && (
          <>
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
          </>
        )}
      </div>
    </Sheet>
  )
}
