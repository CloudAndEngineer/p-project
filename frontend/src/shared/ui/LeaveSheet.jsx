import { Button } from './Button.jsx'
import { Sheet } from './Sheet.jsx'

// 홈을 누를 때 뜨는 시트(2026-12-18): 저장할지 말지만 고른다.
// onSave: 저장하고 나가기(이 기기에 남기고 홈으로) · onDiscard: 저장 없이 나가기(지우고 홈으로)
export function LeaveSheet({ title, text, onSave, onDiscard, onClose }) {
  return (
    <Sheet
      title={title}
      onClose={onClose}
      footer={
        <div style={{ display: 'grid', gap: 8, width: '100%' }}>
          <Button onClick={onSave}>저장하고 나가기</Button>
          <Button variant="outline" onClick={onDiscard}>
            저장 없이 나가기
          </Button>
        </div>
      }
    >
      <p>{text}</p>
    </Sheet>
  )
}
