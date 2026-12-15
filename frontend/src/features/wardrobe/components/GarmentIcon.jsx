// 사진 없이 색을 선택하는 폼에 사용하는 색상 칩.
export function GarmentIcon({ color, size = 40 }) {
  return (
    <span
      aria-hidden="true"
      style={{
        display: 'inline-block',
        width: size,
        height: size,
        border: '1px solid var(--color-line)',
        borderRadius: 'var(--radius-control)',
        backgroundColor: color ?? 'var(--color-line-soft)',
      }}
    />
  )
}
