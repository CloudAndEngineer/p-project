import { useRef } from 'react'
import { useNavigate, useParams, useSearchParams } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import { queryKeys } from '../../../shared/api/queryKeys.js'
import { useOwnedCloset } from '../../../shared/api/useCloset.js'
import { useMyAvatar } from '../../../shared/api/useMyAvatar.js'
import { lookFromAvatar } from '../../../shared/renderer/look.js'
import { AvatarStage } from '../../../shared/ui/AvatarStage.jsx'
import { Screen } from '../../../shared/ui/Screen.jsx'
import { Spinner } from '../../../shared/ui/Spinner.jsx'
import { TopBar } from '../../../shared/ui/TopBar.jsx'
import { resultApi } from '../api/resultApi.js'
import { TryOnPreview } from '../components/TryOnPreview.jsx'
import { fitName, outfitOfFit } from '../model/poll.js'
import styles from '../components/result.module.css'

// 실사 착장 미리보기(개발 서버 전용 /__fitme/try-on). 결과 화면 본문에서 빼고 [실사 착장 미리보기 →]로만 들어온다.
// 사진 고르기 · 필수 동의 · 만들기를 이 화면에서 한다. 코디는 결과 화면과 같은 추천 캐시에서 rank로 찾는다.
export default function TryOnPage() {
  const { sessionId } = useParams()
  const [params] = useSearchParams()
  const rank = Number(params.get('rank') ?? 1)
  const navigate = useNavigate()
  const avatar = useMyAvatar()
  const closet = useOwnedCloset()
  const stageRef = useRef(null)
  const rec = useQuery({ queryKey: queryKeys.recommendations(sessionId), queryFn: () => resultApi.recommend(sessionId, []), retry: false, staleTime: Infinity })
  const back = () => navigate(`/sessions/${sessionId}/result`)

  if (rec.isPending) {
    return (
      <Screen align="center">
        <Spinner size="large" />
      </Screen>
    )
  }
  const fit = rec.data?.fits?.find((f) => f.rank === rank) ?? rec.data?.fits?.[0]
  if (!fit) {
    return (
      <Screen gap={14}>
        <TopBar onBack={back} backLabel="추천 코디로" />
        <p role="alert" className={styles.error}>코디를 찾지 못했어요. 추천 코디 화면에서 다시 열어 주세요.</p>
      </Screen>
    )
  }
  const closetById = new Map(closet.items.map((g) => [g.garmentId, g]))
  const items = fit.items.map((g) => ({ ...g, ...closetById.get(g.garmentId), imageUrl: closetById.get(g.garmentId)?.imageUrl ?? g.imageUrl }))

  return (
    <Screen gap={14}>
      <TopBar onBack={back} backLabel="추천 코디로" />
      <header className={styles.resultHeading}>
        <h1>실사 착장 미리보기</h1>
        <p>{fitName(fit.rank)}에 있는 옷 한 벌을 실사 이미지로 입혀 봐요</p>
      </header>
      <div ref={stageRef} className={styles.stagePanel}>
        <AvatarStage outfit={outfitOfFit({ ...fit, items })} look={lookFromAvatar(avatar.data)} height={260} radius={8} frame className={styles.stageMain} alt={`${fitName(fit.rank)} 착장`} />
      </div>
      <TryOnPreview garments={items} stageRef={stageRef} standalone />
    </Screen>
  )
}
