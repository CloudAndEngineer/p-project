import stage from '../../../shared/ui/AvatarStage.module.css'

// 예시 코디 사진(첫 화면 · 결과 예시). 판 모양은 결과 화면의 실사 판(AvatarStage frame)과 같다.
// span으로 그린다: 첫 화면에서는 [코디 결과 예시 보기] 버튼 안에 들어간다.
// 사진(2:3)보다 넓은 판에서 양옆이 이어져 보이게, 판 배경을 사진의 연회색 배경(위에서 아래로 잰 색)에 맞춘다.
// 사진 양 끝은 판 배경으로 흐리게 이어서, 색이 조금 달라도 경계선이 보이지 않게 한다.
// 그래서 밝게 하는 효과(stageLight)는 쓰지 않는다. 사진을 바꾸면 이 색도 다시 잰다.
const PHOTO_BACKDROP = 'linear-gradient(180deg, #bfbfbc 0%, #c9c9c8 26%, #c9c9c9 52%, #c1c2bf 78%, #d4d4d3 100%)'
const EDGE_FADE = 'linear-gradient(90deg, transparent 0%, #000 14%, #000 86%, transparent 100%)'

// 고정 높이(숫자)일 때는 사진 비율(848:1264)만큼만 너비를 잡아, 사진 양옆에 빈 판이 남지 않게 한다(2026-12-18).
const PHOTO_RATIO = 848 / 1264

export function ExamplePhoto({ src, alt = '', height, radius = 8, className = '' }) {
  const width = typeof height === 'number' ? Math.round(height * PHOTO_RATIO) : undefined
  return (
    <span className={`${stage.stage} ${className}`} style={{ display: 'flex', height, width, maxWidth: '100%', margin: '0 auto', borderRadius: radius }}>
      <span className={stage.photoFrame} style={{ background: PHOTO_BACKDROP }}>
        <img className={stage.studioPhoto} src={src} alt={alt} draggable="false" decoding="async" style={{ maskImage: EDGE_FADE, WebkitMaskImage: EDGE_FADE }} />
      </span>
    </span>
  )
}
