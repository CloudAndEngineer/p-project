import { useEffect, useState } from 'react'
import { garmentSampleSource, sampleParts } from './garmentSample.js'
import styles from './GarmentPhotoSample.module.css'

export function GarmentPhotoSample({ type, slot, color }) {
  const { key } = sampleParts({ type, slot, color })
  const [sample, setSample] = useState(null)
  useEffect(() => {
    let active = true
    garmentSampleSource({ type, slot, color })
      .then((src) => { if (active) setSample({ key, src }) })
      .catch(() => {})
    return () => { active = false }
  }, [type, slot, color, key])
  return sample?.key === key && sample.src ? <img className={styles.sample} src={sample.src} alt="" /> : null
}
