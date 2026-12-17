import { useState } from 'react'
import { BASE_OUTFIT } from '../../../shared/renderer/outfits.js'
import { AvatarStage } from '../../../shared/ui/AvatarStage.jsx'
import { Button } from '../../../shared/ui/Button.jsx'
import { GarmentPhotoSample } from '../../../shared/ui/GarmentPhotoSample.jsx'
import { Spacer } from '../../../shared/ui/Screen.jsx'
import { Spinner } from '../../../shared/ui/Spinner.jsx'
import { DECISIONS, garmentName, outfitOf, slotLabel, wonLabel } from '../model/garment.js'
import { PurchaseProgress } from './RegisterSteps.jsx'
import styles from './purchase.module.css'

// 코디에는 내 옷만 쓴다(기본 제공 의상 없음, recommendation.md 8 · 9-1)
const SOURCE = {
  CANDIDATE: ['구매 후보', styles.sourceCandidate],
  OWNED: ['내 옷', styles.sourceMine],
}

function ItemRow({ g, isCandidate }) {
  const [label, cls] = isCandidate ? SOURCE.CANDIDATE : SOURCE[g.source] ?? SOURCE.OWNED
  return (
    <li className={styles.item}>
      {g.imageUrl ? <img src={g.imageUrl} alt="" className={styles.itemThumb} />
        : g.entry === 'QUICK' ? <span className={`${styles.itemThumb} ${styles.itemSample}`}><GarmentPhotoSample type={g.type} slot={g.slot} color={g.colorHex} /></span>
          : <span className={styles.itemThumb} style={{ background: g.colorHex }} />}
      <span className={styles.itemName}>
        <span className={styles.itemSlot}>{slotLabel(g.slot)}</span>
        <b>{garmentName(g)}</b>
      </span>
      <span className={`${styles.source} ${cls}`}>{label}</span>
    </li>
  )
}

// ③ 비교 (FR-42 · FR-43, result-sharing.md 4-4): 후보 + 내 옷 핏 최대 3개(내 옷 먼저), 비슷한 옷과 나란히 보기, 구매 판단.
export function CompareStep({ look, reco, garment, loading, error, onRetry, decision, onDecide, deciding, onAnother, onHome }) {
  const [fitIndex, setFitIndex] = useState(0)
  const [side, setSide] = useState(false)
  const bought = garment.source === 'OWNED'

  if (loading) {
    return (
      <>
        <PurchaseProgress current={2} />
        <div className={styles.waiting} role="status">
          <Spinner size="large" />
          <b>가진 옷과 맞춰 보고 있어요…</b>
        </div>
      </>
    )
  }
  if (error || !reco) {
    return (
      <>
        <PurchaseProgress current={2} />
        <p role="alert" className={styles.error}>
          코디를 만들지 못했어요.
        </p>
        <Button variant="outline" onClick={onRetry}>
          다시 시도
        </Button>
      </>
    )
  }

  const fits = reco.fits
  const fit = fits[Math.min(fitIndex, fits.length - 1)]
  const outfit = fit ? outfitOf(fit.items, BASE_OUTFIT) : outfitOf([garment], BASE_OUTFIT)
  const similar = reco.similar[0]
  // 나란히 보기: 같은 핏에서 후보 자리만 비슷한 내 옷으로 바꾼다
  const mineItems = fit && similar ? fit.items.map((g) => (g.garmentId === garment.garmentId ? similar : g)) : null
  const mineOutfit = mineItems ? outfitOf(mineItems, BASE_OUTFIT) : null
  const outfitItems = fit ? fit.items : [garment]
  // 맞는 내 옷이 없는 자리는 비워 둔다(기본 제공 의상으로 채우지 않음)
  const missing = (reco.missingSlots ?? []).map(slotLabel).join(' · ')
  const hard = reco.ownedComboCount <= 1
  const c = garment.candidate ?? {}

  return (
    <>
      <PurchaseProgress current={2} />
      <div className={styles.heading}>
        <h1 className={styles.title}>이 옷과 어울리는 내 옷 조합</h1>
        <span className={styles.sub}>
          {missing
            ? `가진 옷과 맞추기 어려워요. 이 옷과 맞는 내 옷이 없는 자리(${missing})는 비워 뒀어요.`
            : hard
              ? '가진 옷과 맞추기 어려워요. 맞는 내 옷이 적거나 계절 · 격식이 달라요.'
              : `내 옷으로 만든 조합이 ${reco.ownedComboCount}개 있어요. 잘 어울리는 ${fits.length}개를 골랐어요.`}
        </span>
      </div>

      {fits.length > 1 && (
        <div role="tablist" aria-label="추천 핏" className={styles.tabs}>
          {fits.map((f, i) => (
            <button key={f.fitId} type="button" role="tab" aria-selected={i === fitIndex} className={styles.pill} onClick={() => setFitIndex(i)}>
              핏 {i + 1}
            </button>
          ))}
        </div>
      )}

      {side && mineOutfit ? (
        <div className={styles.stageWrap}>
          <div className={styles.compareCol}>
            <AvatarStage outfit={outfit} garments={outfitItems} tryOn look={look} width="100%" height={240} radius={8} frame controls={false} className={styles.photoTile} alt="구매 후보를 입은 착장">
              <span className={`${styles.stageTag} ${styles.stageTagStrong}`}>구매 후보</span>
            </AvatarStage>
            <span className={styles.compareLabel}>{garmentName(garment)}</span>
          </div>
          <div className={styles.compareCol}>
            <AvatarStage outfit={mineOutfit} garments={mineItems} tryOn look={look} width="100%" height={240} radius={8} frame controls={false} className={styles.photoTile} alt="비슷한 내 옷을 입은 착장">
              <span className={styles.stageTag}>내 옷</span>
            </AvatarStage>
            <span className={styles.compareLabel}>{garmentName(similar)}</span>
          </div>
        </div>
      ) : (
        <AvatarStage outfit={outfit} garments={outfitItems} tryOn look={look} width="100%" height={300} radius={8} frame controls={false} className={styles.photoTile} alt={`핏 ${fitIndex + 1} 착장`}>
          <span className={`${styles.stageTag} ${styles.stageTagStrong}`}>구매 후보를 입었어요</span>
        </AvatarStage>
      )}

      {fit && (
        <>
          <ul className={styles.items} aria-label={`핏 ${fitIndex + 1} 구성`}>
            {fit.items.map((g) => (
              <ItemRow key={g.garmentId} g={g} isCandidate={g.garmentId === garment.garmentId} />
            ))}
          </ul>
          <ul className={styles.reasons} aria-label="이렇게 고른 이유">
            {fit.reasons.map((r) => (
              <li key={r}>{r}</li>
            ))}
          </ul>
        </>
      )}

      {similar && (
        <section className={styles.similar} aria-label="비슷한 옷">
          <b>비슷한 옷이 이미 있어요</b>
          <ul className={styles.items}>
            {reco.similar.map((g) => (
              <ItemRow key={g.garmentId} g={g} />
            ))}
          </ul>
          <span className={styles.hint}>같은 종류에 같은 색이에요. 두 착장을 나란히 보고 정해 보세요.</span>
          <Button variant="outline" size="medium" aria-pressed={side} onClick={() => setSide((v) => !v)}>
            {side ? '구매 후보만 보기' : '나란히 보기'}
          </Button>
        </section>
      )}

      {(c.priceKrw != null || c.productUrl || c.memo) && (
        <div className={styles.info}>
          {c.priceKrw != null && <span>가격 {wonLabel(c.priceKrw)}</span>}
          {c.productUrl && (
            <a href={c.productUrl} target="_blank" rel="noopener noreferrer">
              상품 페이지 열기 ↗
            </a>
          )}
          {c.memo && <span>메모 · {c.memo}</span>}
        </div>
      )}

      <section className={styles.section} aria-label="구매 판단">
        <span className={styles.label}>이 옷, 어떻게 할까요?</span>
        {bought ? (
          <span className={styles.bought}>샀어요 · 내 옷장으로 옮겼어요. 이제 코디 추천에 쓰여요.</span>
        ) : (
          <>
            <div role="radiogroup" aria-label="구매 판단" className={styles.decide}>
              {DECISIONS.map((d) => (
                <button key={d.code} type="button" role="radio" aria-checked={decision === d.code} className={styles.pill} disabled={deciding} onClick={() => onDecide(d.code)}>
                  {d.label}
                </button>
              ))}
            </div>
            <span className={styles.hint}>나중에 지난 구매 후보에서 바꿀 수 있어요.</span>
            <Button variant="outline" size="medium" disabled={deciding} onClick={() => onDecide('BOUGHT')}>
              샀어요 · 내 옷장으로 옮기기
            </Button>
          </>
        )}
      </section>

      <Spacer />
      <div className={styles.buttons}>
        <Button variant="outline" onClick={onHome}>
          구매 후보 목록
        </Button>
        <Button onClick={onAnother}>다른 옷 등록하기</Button>
      </div>
    </>
  )
}
