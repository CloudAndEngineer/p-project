import { useState } from 'react'
import { CLOSET_NEED_TEXT } from '../../../shared/model/closet.js'
import { SLOTS, attrsOfType, typesOfSlot } from '../../../shared/model/garments.js'
import { Button } from '../../../shared/ui/Button.jsx'
import { Sheet } from '../../../shared/ui/Sheet.jsx'
import { BASE_COLORS, QUICK_GROUPS, QUICK_PALETTE, brightnessOf } from '../model/quick.js'
import { GarmentIcon } from './GarmentIcon.jsx'
import { Heading, SourceCard } from './RegisterSteps.jsx'
import styles from './wardrobe.module.css'

const cx = (...c) => c.filter(Boolean).join(' ')

// 코디 추천 최소 조건 진행 표시(R0 · Q1). needs: closetNeeds() 결과 [{ key, label, ok }]
function NeedBar({ needs }) {
  const done = needs.every((n) => n.ok)
  return (
    <div className={styles.needBar} role="status">
      <span className={styles.needText}>{done ? '코디 추천에 필요한 옷이 모두 있어요' : CLOSET_NEED_TEXT}</span>
      <div className={styles.needChips}>
        {needs.map((n) => (
          <span key={n.key} className={cx(styles.needChip, n.ok && styles.needChipOk)}>{n.ok ? '✓ ' : ''}{n.label}</span>
        ))}
      </div>
    </div>
  )
}

// ── R0 넣는 방법(wardrobe.md 1-1 R0 · 1-16, PRD v5 7-2) ─────────────────
// 최소 조건 전에는 [빠르게 넣기]를 위에 두고 "처음엔 추천"
export function MethodStep({ needs, onQuick, onPhoto }) {
  const ready = needs.every((n) => n.ok)
  const quick = <SourceCard key="quick" icon="bolt" title="빠르게 넣기" badge={ready ? null : '처음엔 추천'} desc="사진 없이 목록에서 체크하고 색만 골라요" onClick={onQuick} />
  const photo = <SourceCard key="photo" icon="camera" title="사진으로 넣기" desc="옷 사진에서 색 · 모양을 찾아 더 비슷하게 그려요" onClick={onPhoto} />
  return (
    <>
      <Heading title="옷을 어떻게 넣을까요?" sub="사진이 없어도 넣을 수 있어요. 나중에 사진을 붙일 수도 있어요" />
      <NeedBar needs={needs} />
      <div className={styles.section} role="group" aria-label="넣는 방법">
        {ready ? [photo, quick] : [quick, photo]}
      </div>
      <span className={styles.note}>상의 · 하의 · 아우터 · 원피스 · 신발을 넣을 수 있어요. 가방 · 모자 · 액세서리는 옷장에 넣지 않아요</span>
    </>
  )
}

// R0에 이어 하기 저장이 있을 때(wardrobe.md 1-17). draft: garmentDraft 값
const STEP_TEXT = { find: '옷 찾기', color: '색 확인', review: '확인 · 저장' }
export function DraftSheet({ draft, onResume, onDiscard, onClose }) {
  const n = (draft.items ?? []).filter((i) => i.on).length
  return (
    <Sheet
      title="넣던 옷이 있어요"
      subtitle={`찾은 옷 ${n}벌 · ${STEP_TEXT[draft.step] ?? '옷 찾기'}까지 했어요`}
      onClose={onClose}
      footer={
        <div className={styles.section} style={{ width: '100%' }}>
          <Button onClick={onResume}>이어서 넣기</Button>
          <Button variant="outline" onClick={onDiscard}>지우고 새로 넣기</Button>
        </div>
      }
    >
      <div className={styles.thumbs}>
        {(draft.items ?? []).filter((i) => i.on).slice(0, 6).map((it) => (
          <span key={it.id} className={styles.thumb}>{it.crop ? <img src={it.crop} alt="" /> : <GarmentIcon type={it.type} slot={it.slot} color={it.color?.hex} size={36} />}</span>
        ))}
      </div>
      <span className={styles.note}>잘라 둔 옷과 고른 색만 이 기기에 남아 있어요. 원본 사진은 남기지 않아요</span>
    </Sheet>
  )
}

// ── Q1 목록 체크(wardrobe.md 1-16 · 1-16-2) ──────────────────────────
// 20개 목록을 묶음별로 보여 주고 가진 옷을 체크한다. 체크한 행에만 10색 줄이 펼쳐지고 기본색이 골라져 있다.
// 같은 종류 두 번째 벌 · 목록에 없는 옷은 [목록에 없는 옷] → Q2(1-16-1).
// 행 머리(체크 버튼)와 색 줄은 형제 요소라, 색을 눌러도 체크가 풀리지 않는다.
function QuickPalette({ label, item, onColor }) {
  return (
    <div className={styles.palette} role="radiogroup" aria-label={`${label} 색`}>
      {QUICK_PALETTE.map((c) => {
        const picked = item.color?.name === c.name
        return (
          <button key={c.name} type="button" role="radio" aria-checked={picked} aria-label={c.name} title={c.name}
            className={cx(styles.paletteDot, picked && styles.paletteDotOn)} style={{ '--dot': c.hex }}
            onClick={() => !picked && onColor(item.id, c.name)} />
        )
      })}
    </div>
  )
}

const colorLine = (item) => `${item.color.source === 'default' ? '기본색' : '선택한 색'} · ${item.color.name}`

// items: Q1에서 고른 옷 초안(id = quick-{품목 id}). needs: 옷장 + 고른 옷 기준의 최소 조건
export function QuickStep({ items, needs, onToggle, onColor, onMore, onSave, saving, error }) {
  const byId = new Map(items.map((i) => [i.id, i]))
  const left = items.filter((i) => !i.savedId)
  return (
    <>
      <Heading title="가지고 있는 옷을 체크해 주세요" sub="체크하면 흔한 색이 먼저 골라져요. 다르면 색만 바꿔 주세요" />
      <NeedBar needs={needs} />
      {QUICK_GROUPS.map((group) => (
        <section key={group.code} className={styles.quickGroup} aria-labelledby={`quick-${group.code}`}>
          <h3 id={`quick-${group.code}`} className={styles.quickGroupTitle}>{group.label}</h3>
          {group.items.map((q) => {
            const item = byId.get(`quick-${q.id}`)
            const on = Boolean(item)
            const saved = Boolean(item?.savedId)
            return (
              <div key={q.id} className={cx(styles.quickRow, on && styles.quickRowOn)}>
                <button type="button" role="checkbox" aria-checked={on} disabled={saved} className={styles.quickHead} onClick={() => onToggle(q)}>
                  <span className={cx(styles.quickCheck, on && styles.quickCheckOn)} aria-hidden="true">{on ? '✓' : ''}</span>
                  <GarmentIcon type={q.type} slot={q.slot} color={item?.color?.hex ?? '#C9C8C4'} size={34} />
                  <span className={styles.quickLabel}>
                    <b>{q.label}</b>
                    {saved ? <span>✓ 넣었어요</span> : on && <span>{colorLine(item)}</span>}
                  </span>
                </button>
                {on && !saved && <QuickPalette label={q.label} item={item} onColor={onColor} />}
              </div>
            )
          })}
        </section>
      ))}

      <button type="button" className={styles.moreButton} onClick={onMore}>
        + 목록에 없는 옷 · 같은 종류 한 벌 더
      </button>

      <div className={styles.quickFooter}>
        {error && <span className={styles.error} role="alert">{error}</span>}
        <Button onClick={onSave} loading={saving} inactive={!left.length}>{left.length}벌 옷장에 넣기</Button>
      </div>
    </>
  )
}

// ── Q2 한 벌씩 만들기(wardrobe.md 1-16-1) ─────────────────────────────
// 종류 → 세부 종류 → 기본색 12 → 밝기 5(60칸) → 기장 · 핏(선택, 안 고르면 기본 모양)
// onSave({ type, cell, picked }) — 부모가 quickDraft로 만들어 겹침 확인 뒤 저장한다
const OPTIONAL_KEYS = ['length', 'fit']
export function MakeStep({ onSave, saving, error }) {
  const [slot, setSlot] = useState(null)
  const [type, setType] = useState(null)
  const [base, setBase] = useState(null)
  const [cell, setCell] = useState(null)
  const [picked, setPicked] = useState({})
  const optional = type ? attrsOfType(type).filter((s) => OPTIONAL_KEYS.includes(s.key)) : []
  const pickSlot = (code) => {
    setSlot(code)
    setType(null)
    setPicked({})
  }
  const pickType = (code) => {
    setType(code)
    setPicked({})
  }
  const pickBase = (code) => {
    setBase(code)
    setCell(brightnessOf(code).find((c) => c.step === 0))
  }
  const typeObj = type ? typesOfSlot(slot).find((t) => t.code === type) : null
  return (
    <>
      <Heading title="한 벌씩 만들기" sub="목록에 없는 옷이나 같은 종류 두 번째 벌을 넣어요" />

      <div className={styles.makeStep}>
        <span className={styles.sectionTitle}>1. 종류</span>
        <div className={styles.chips}>
          {SLOTS.map((s) => (
            <button key={s.code} type="button" className={cx(styles.chip, slot === s.code && styles.chipOn)} onClick={() => pickSlot(s.code)} aria-pressed={slot === s.code}>{s.label}</button>
          ))}
        </div>
      </div>

      {slot && (
        <div className={styles.makeStep}>
          <span className={styles.sectionTitle}>2. 세부 종류</span>
          <div className={styles.chips}>
            {typesOfSlot(slot).map((t) => (
              <button key={t.code} type="button" className={cx(styles.chip, type === t.code && styles.chipOn)} onClick={() => pickType(t.code)} aria-pressed={type === t.code}>{t.label}</button>
            ))}
          </div>
        </div>
      )}

      {type && (
        <div className={styles.makeStep}>
          <span className={styles.sectionTitle}>3. 기본색</span>
          <div className={styles.palette} role="radiogroup" aria-label="기본색">
            {BASE_COLORS.map((c) => (
              <button key={c.base} type="button" role="radio" aria-checked={base === c.base} aria-label={c.baseLabel} title={c.baseLabel}
                className={cx(styles.paletteDot, base === c.base && styles.paletteDotOn)} style={{ '--dot': c.hex }} onClick={() => pickBase(c.base)} />
            ))}
          </div>
        </div>
      )}

      {base && (
        <div className={styles.makeStep}>
          <span className={styles.sectionTitle}>4. 밝기</span>
          <div className={styles.chips} role="radiogroup" aria-label="밝기">
            {brightnessOf(base).map((c) => (
              <button key={c.name} type="button" role="radio" aria-checked={cell?.name === c.name} className={cx(styles.chip, styles.chipSmall, styles.shadeChip, cell?.name === c.name && styles.chipOn)} onClick={() => setCell(c)}>
                <span className={styles.dot} style={{ background: c.hex }} aria-hidden="true" />
                {c.name}
              </button>
            ))}
          </div>
        </div>
      )}

      {cell && optional.length > 0 && (
        <div className={styles.makeStep}>
          <span className={styles.sectionTitle}>5. 기장 · 핏 <span className={styles.note}>(선택 · 안 고르면 기본 모양)</span></span>
          {optional.map((spec) => (
            <div key={spec.key} className={styles.attrRow}>
              <span className={styles.attrLabel}>{spec.label}</span>
              <div className={styles.chips}>
                {spec.options.map(([code, label]) => {
                  const on = picked[spec.key] === code
                  return (
                    <button key={code} type="button" className={cx(styles.chip, styles.chipSmall, on && styles.chipOn)} onClick={() => setPicked({ ...picked, [spec.key]: on ? null : code })} aria-pressed={on}>
                      {label}
                    </button>
                  )
                })}
              </div>
            </div>
          ))}
        </div>
      )}

      {cell && (
        <div className={styles.makePreview}>
          <GarmentIcon type={type} slot={slot} color={cell.hex} size={64} />
          <span className={styles.quickLabel}>
            <b>{cell.name} {typeObj?.label}</b>
            <span className={styles.quickMark}>⚡ 빠르게 넣음 · 템플릿 그림</span>
          </span>
        </div>
      )}

      <div className={styles.quickFooter}>
        {error && <span className={styles.error} role="alert">{error}</span>}
        <Button onClick={() => onSave({ type, cell, picked })} loading={saving} inactive={!cell}>옷장에 넣기</Button>
      </div>
    </>
  )
}
