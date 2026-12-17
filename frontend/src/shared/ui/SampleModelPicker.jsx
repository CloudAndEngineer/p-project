import { chooseSampleModel } from '../renderer/usePersonImage.js'
import styles from './SampleModelPicker.module.css'

const OPTIONS = [
  ['FEMALE', '여성'],
  ['MALE', '남성'],
]

// 예시 모델 여성 · 남성 고르기(이슈 #56 B3). 누르면 모든 아바타 자리의 예시 모델이 바로 바뀐다.
export function SampleModelPicker({ value, className = '' }) {
  return (
    <div className={`${styles.picker} ${className}`} role="group" aria-label="예시 모델 고르기">
      {OPTIONS.map(([code, label]) => (
        <button key={code} type="button" className={styles.option} aria-pressed={value === code} onClick={() => chooseSampleModel(code)}>
          {label}
        </button>
      ))}
    </div>
  )
}
