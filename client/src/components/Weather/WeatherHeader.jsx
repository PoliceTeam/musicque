import React, { useEffect, useState } from 'react'
import { Tooltip } from 'antd'
import { getCurrentWeather } from '../../services/api'
import Glyph from '../Brand/Glyph'
import PenIcon from '../Social/PenIcon'
import './weather-header.css'

const REFRESH_MS = 600_000

const isRainy = (code, text) =>
  (code >= 1150 && code <= 1201) ||
  (code >= 1240 && code <= 1246) ||
  (code >= 1273 && code <= 1276) ||
  [1063, 1087, 1282].includes(code) ||
  /rain|drizzle|shower/.test(text)

// weatherapi.com chỉ trả mô tả tiếng Anh, nên quy về năm kiểu trời có hình và tên tiếng Việt.
const describe = ({ temp_c: temp, condition, is_day: isDay }) => {
  const code = condition?.code
  const text = condition?.text?.toLowerCase() || ''
  if (isRainy(code, text)) return { label: 'Trời mưa', tone: 'rain', icon: <PenIcon name='rain' /> }
  if (code === 1000 || /sunny|clear/.test(text)) {
    if (!isDay) return { label: 'Trời quang', tone: 'cloud', icon: <Glyph name='moon' size={20} weight={10} /> }
    return { label: 'Trời nắng', tone: temp > 30 ? 'hot' : 'sun', icon: <Glyph name='sun' size={20} weight={10} /> }
  }
  return { label: 'Trời nhiều mây', tone: 'cloud', icon: <PenIcon name='cloud' /> }
}

/** Thời tiết trong topbar: hình + nhiệt độ, chi tiết nằm trong tooltip. Không lấy được dữ liệu thì không hiện. */
const WeatherHeader = () => {
  const [current, setCurrent] = useState(null)

  useEffect(() => {
    const load = () =>
      getCurrentWeather()
        .then((response) => setCurrent(response.data?.data?.current || null))
        .catch((error) => console.error('[Thời tiết] Không lấy được dữ liệu:', error.message))

    load()
    const timer = setInterval(load, REFRESH_MS)
    return () => clearInterval(timer)
  }, [])

  if (!current) return null

  const { label, tone, icon } = describe(current)
  const detail = [
    label,
    `cảm giác như ${Math.round(current.feelslike_c)}°`,
    Number.isFinite(current.humidity) && `độ ẩm ${current.humidity}%`,
  ].filter(Boolean).join(' · ')

  return (
    <Tooltip title={detail}>
      <span className={`mq-weather mq-weather--${tone}`} tabIndex={0} role='img' aria-label={`${Math.round(current.temp_c)} độ. ${detail}`}>
        {icon}
        {Math.round(current.temp_c)}°
      </span>
    </Tooltip>
  )
}

export default WeatherHeader
