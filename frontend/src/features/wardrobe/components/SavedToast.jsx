import { Button } from '../../../shared/ui/Button.jsx'
import styles from './wardrobe.module.css'

// 저장 뒤 토스트(wardrobe.md 1-1 "R4 · R5 저장 뒤", PRD v5 7-0 "03 저장"). 공용 토스트는 버튼을 못 넣어 이 기능 안에 둔다.
// firstReady: 이번 저장으로 최소 조건(상의 · 하의(또는 원피스) · 신발)을 처음 채움 → 큰 버튼 [첫 코디 받기]
// ready: 최소 조건을 채움(아니면 [코디 추천 받기] 대신 [옷 더 넣기])
// photo: 사진으로 넣었으면 "원본은 바로 지워요"
// onCloset: 없으면 [옷장 보기]를 빼고(이미 옷장일 때) 닫기 버튼을 둔다
export function SavedToast({ count, toWish, photo, ready, firstReady, missing = [], onCloset, onRecommend, onMore, onClose, starting }) {
  const where = toWish ? '갖고 싶은 옷에' : '옷장에'
  return (
    <div className={styles.savedToast} role="status" aria-live="polite">
      <span className={styles.savedToastText}>
        <span aria-hidden="true" className={styles.savedToastCheck}>✓</span>
        {count}벌을 {where} 넣었어요{photo ? ' · 원본은 바로 지워요' : ''}
      </span>
      {firstReady ? (
        <>
          <b className={styles.savedToastReady}>코디 받을 준비가 끝났어요</b>
          <Button onClick={onRecommend} loading={starting}>첫 코디 받기</Button>
          {onCloset ? <Button variant="ghost" size="medium" onClick={onCloset}>옷장 보기</Button> : <Button variant="ghost" size="medium" onClick={onClose}>닫기</Button>}
        </>
      ) : (
        <>
          {!ready && missing.length > 0 && <span className={styles.note}>코디 추천에는 {missing.join(' · ')}도 필요해요</span>}
          <div className={styles.actionsHalf}>
            {onCloset ? <Button size="medium" variant="outline" onClick={onCloset}>옷장 보기</Button> : <Button size="medium" variant="outline" onClick={onClose}>닫기</Button>}
            {ready ? (
              <Button size="medium" onClick={onRecommend} loading={starting}>코디 추천 받기</Button>
            ) : (
              <Button size="medium" onClick={onMore}>옷 더 넣기</Button>
            )}
          </div>
        </>
      )}
    </div>
  )
}
