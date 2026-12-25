import React, { useCallback, useEffect, useState } from 'react'
import { Alert, Segmented, Spin, Tooltip } from 'antd'
import { getCoinEconomyStats } from '../../services/api'
import { buildCoinFlows } from './coinFlows'
import './coin-economy.css'

const PERIOD_OPTIONS = [
  { label: '7 ngày', value: '7d' },
  { label: '30 ngày', value: '30d' },
  { label: 'Toàn bộ', value: 'all' },
]

const formatNumber = (value) =>
  new Intl.NumberFormat('vi-VN', { maximumFractionDigits: 0 }).format(Number(value) || 0)

const formatSigned = (value) => `${value > 0 ? '+' : value < 0 ? '−' : ''}${formatNumber(Math.abs(value))}`

const formatDate = (value) =>
  new Intl.DateTimeFormat('vi-VN', { day: '2-digit', month: '2-digit', year: 'numeric' }).format(new Date(value))

const Figure = ({ label, value, note, tone = '' }) => (
  <div className={`ce-figure ${tone}`.trim()}>
    <span className='ce-figure__label'>{label}</span>
    <strong className='ce-figure__value'>{formatNumber(value)} <small>PC</small></strong>
    <span className='ce-figure__note'>{note}</span>
  </div>
)

const FlowBar = ({ side, flow, max, total }) => {
  if (!flow.value) return <span className='ce-bar__none'>0</span>
  const share = Math.round((flow.value / total) * 100)
  return (
    <Tooltip
      title={(
        <span className='ce-tip'>
          {flow.parts.map((part) => (
            <span key={part.label}><b>{formatNumber(part.value)} PC</b> {part.label}</span>
          ))}
          <span>{share < 1 ? 'Dưới 1%' : `${share}%`} tổng PC {side === 'in' ? 'vào ví' : 'ra khỏi ví'}</span>
        </span>
      )}
    >
      <span className={`ce-bar ce-bar--${side}`} tabIndex={0}>
        <span className='ce-bar__fill' style={{ width: `calc((100% - 74px) * ${flow.value / max})` }} aria-hidden='true' />
        <span className='ce-bar__value'>{formatNumber(flow.value)}</span>
        <span className='ce-sr'>{flow.parts.map((part) => <span key={part.label}>{part.label}</span>)}</span>
      </span>
    </Tooltip>
  )
}

const FlowChart = ({ totals, trackingSince }) => {
  const { rows, quiet, max, totalIn, totalOut } = buildCoinFlows(totals)

  return (
    <section className='mq-card ce-block' aria-label='Dòng tiền theo nguồn'>
      <div className='ce-block__head'>
        <h3>Tiền đi đâu, về đâu</h3>
        {trackingSince && <span>Sổ ghi từ {formatDate(trackingSince)}</span>}
      </div>
      {rows.length === 0 ? (
        <p className='ce-none'>Chưa có giao dịch nào trong khoảng thời gian này.</p>
      ) : (
        <table className='ce-flow'>
          <thead>
            <tr>
              <th scope='col'>Nguồn</th>
              <th scope='col' className='ce-flow__out'><span className='ce-key ce-key--out' aria-hidden='true' />Ra khỏi ví <b>{formatNumber(totalOut)}</b></th>
              <th scope='col' className='ce-flow__in'><span className='ce-key ce-key--in' aria-hidden='true' />Vào ví <b>{formatNumber(totalIn)}</b></th>
              <th scope='col' className='ce-flow__net'>Ví tăng/giảm</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((row) => (
              <tr key={row.key}>
                <th scope='row'>{row.label}</th>
                <td className='ce-flow__out'><FlowBar side='out' flow={row.out} max={max} total={totalOut} /></td>
                <td className='ce-flow__in'><FlowBar side='in' flow={row.in} max={max} total={totalIn} /></td>
                <td className='ce-flow__net'>{formatSigned(row.in.value - row.out.value)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
      {rows.length > 0 && quiet.length > 0 && <p className='ce-quiet'>Không có giao dịch: {quiet.join(', ')}.</p>}
    </section>
  )
}

const TopUsers = ({ users }) => (
  <section className='mq-card ce-block' aria-label='Ví hoạt động nhiều nhất'>
    <div className='ce-block__head'>
      <h3>Ví hoạt động nhiều nhất</h3>
      <span>Xếp theo tổng PC nhận và chi</span>
    </div>
    {users.length === 0 ? (
      <p className='ce-none'>Chưa ai có giao dịch trong khoảng thời gian này.</p>
    ) : (
      <table className='ce-users'>
        <thead>
          <tr><th scope='col'>Người dùng</th><th scope='col'>Giao dịch</th><th scope='col'>Nhận</th><th scope='col'>Chi</th><th scope='col'>Tăng/giảm</th></tr>
        </thead>
        <tbody>
          {users.map((user, index) => {
            const name = user.displayName || user.username
            return (
              <tr key={user.userId}>
                <th scope='row'>
                  <span className='ce-user'>
                    <span className='ce-user__rank'>{index + 1}</span>
                    <span className='ce-user__name'><strong>{name}</strong><span>@{user.username}</span></span>
                  </span>
                </th>
                <td>{formatNumber(user.transactionCount)}</td>
                <td>{formatNumber(user.received)}</td>
                <td>{formatNumber(user.spent)}</td>
                <td className={user.net >= 0 ? 'is-up' : 'is-down'}>{formatSigned(user.net)}</td>
              </tr>
            )
          })}
        </tbody>
      </table>
    )}
  </section>
)

/** Kho bạc Polite Coins, nhúng thẳng vào trang hoặc bọc trong modal. active=false thì không tải số liệu. */
const CoinEconomyPanel = ({ active = true }) => {
  const [period, setPeriod] = useState('30d')
  const [stats, setStats] = useState(null)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')

  const loadStats = useCallback(async (signal) => {
    setLoading(true)
    setError('')
    try {
      const { data } = await getCoinEconomyStats(period, { signal })
      setStats(data)
    } catch (requestError) {
      if (requestError.name === 'CanceledError' || requestError.code === 'ERR_CANCELED') return
      setError(requestError.response?.data?.message || 'Không tải được số liệu Polite Coins')
    } finally {
      if (!signal?.aborted) setLoading(false)
    }
  }, [period])

  useEffect(() => {
    if (!active) return undefined
    const controller = new AbortController()
    loadStats(controller.signal)
    return () => controller.abort()
  }, [active, loadStats])

  const totals = stats?.totals || {}
  const houseNet = totals.houseNet || 0

  return (
    <div className='ce'>
      <header className='mq-card ce-head'>
        <div>
          <h2>Dòng chảy Polite Coins</h2>
          <p>
            {stats
              ? `${formatNumber(totals.transactionCount)} giao dịch của ${formatNumber(totals.activeUserCount)} người`
              : 'Đang tải số liệu…'}
          </p>
        </div>
        <div className='ce-head__controls'>
          <Segmented options={PERIOD_OPTIONS} value={period} onChange={setPeriod} aria-label='Khoảng thời gian thống kê' />
          <button type='button' className='mq-btn mq-btn--sm' onClick={() => loadStats()} disabled={loading}>
            {loading ? 'Đang tải…' : 'Tải lại'}
          </button>
        </div>
      </header>

      {error && <Alert type='error' showIcon message={error} />}

      {!stats && loading && <div className='mq-card ce-loading'><Spin /></div>}

      {stats && (
        <div className='ce-body' aria-busy={loading}>
          <section className='ce-figures' aria-label='Tổng quan Polite Coins'>
            <Figure
              tone='is-supply'
              label='Đang lưu hành'
              value={stats.circulation.currentSupply}
              note={`trong ${formatNumber(stats.circulation.userCount)} ví, tính tới lúc này`}
            />
            <Figure label='Đã phát hành' value={totals.issued} note='vốn đăng ký, thưởng ngày, Core, lì xì, quà lễ' />
            <Figure
              label={houseNet >= 0 ? 'Nhà cái thu ròng' : 'Nhà cái chi ròng'}
              value={Math.abs(houseNet)}
              note={houseNet >= 0 ? 'PC được hút bớt khỏi ví người dùng' : 'PC nhà cái bơm thêm vào ví người dùng'}
            />
          </section>
          <FlowChart totals={totals} trackingSince={stats.trackingSince} />
          <TopUsers users={stats.topUsers} />
        </div>
      )}
    </div>
  )
}

export default CoinEconomyPanel
