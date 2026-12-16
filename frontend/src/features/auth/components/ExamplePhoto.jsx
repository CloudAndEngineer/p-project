import stage from '../../../shared/ui/AvatarStage.module.css'

// 예시 코디 사진(첫 화면 · 결과 예시). 판 모양은 결과 화면의 실사 판(AvatarStage frame)과 같다.
// span으로 그린다: 첫 화면에서는 [코디 결과 예시 보기] 버튼 안에 들어간다.
export function ExamplePhoto({ src, alt = '', height, radius = 8, className = '' }) {
  return (
    <span className={`${stage.stage} ${stage.stageLight} ${className}`} style={{ display: 'flex', height, borderRadius: radius }}>
      <span className={stage.photoFrame}>
        <img className={stage.studioPhoto} src={src} alt={alt} draggable="false" decoding="async" />
      </span>
    </span>
  )
}
