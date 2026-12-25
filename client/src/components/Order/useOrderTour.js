import { useCallback, useEffect, useState } from 'react'
import { useAuth } from '../../contexts/AuthContext'
import { useIceCityIntroStatus } from '../IceCity/intro-context'
import { readTour, writeTour } from '../../utils/orderTour'

const FIRST_DELAY = 900
const RETRY_DELAY = 1500

// Đang có cửa sổ khác, đang gõ dở hoặc đang ở tab khác thì chờ, không chen ngang.
const isBusy = () =>
  document.visibilityState === 'hidden'
  || Boolean(document.activeElement?.closest?.('input, textarea, select, [contenteditable="true"]'))
  || [...document.querySelectorAll('[role="dialog"], .ant-modal-wrap')].some((node) => node.getClientRects().length > 0)

export default function useOrderTour(enabled, orderOpen) {
  const { authModal, loading } = useAuth()
  const { pending } = useIceCityIntroStatus()
  const [stage, setStage] = useState(() => (enabled ? readTour() : 'done'))
  const [introOpen, setIntroOpen] = useState(false)

  const go = useCallback((next) => {
    writeTour(next)
    setStage(next)
    setIntroOpen(false)
  }, [])

  const waiting = stage === 'new' && !introOpen && !orderOpen && !pending && !loading && !authModal
  useEffect(() => {
    if (!waiting) return undefined
    let timer
    const attempt = () => {
      if (isBusy()) timer = setTimeout(attempt, RETRY_DELAY)
      else setIntroOpen(true)
    }
    timer = setTimeout(attempt, FIRST_DELAY)
    return () => clearTimeout(timer)
  }, [waiting])

  // Tự tìm ra ô order (bấm, phím "/", dán link) thì bỏ qua màn giới thiệu.
  useEffect(() => {
    if (stage === 'new' && orderOpen) go('guide')
  }, [stage, orderOpen, go])

  return {
    introOpen: introOpen && !orderOpen,
    guiding: enabled && stage === 'guide',
    canReplay: enabled && stage === 'done',
    toGuide: useCallback(() => go('guide'), [go]),
    finish: useCallback(() => go('done'), [go]),
  }
}
