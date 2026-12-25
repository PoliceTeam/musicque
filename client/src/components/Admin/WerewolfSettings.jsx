import React, { useCallback, useEffect, useState } from 'react'
import { InputNumber, Popconfirm, Switch, message } from 'antd'
import { getWerewolfSettings, updateWerewolfSettings } from '../../services/api'

const GROUPS = [
  { title: 'Một vòng chơi', note: 'Lặp lại tới khi có phe thắng', keys: ['nightMs', 'dayMs', 'voteMs'] },
  { title: 'Lúc đặc biệt', note: 'Chỉ xảy ra khi có vai liên quan', keys: ['cupidNightMs', 'hunterMs'] },
  { title: 'Trước và sau ván', note: '', keys: ['autoStartMs', 'endedResetMs'] },
]

const ROUND = [
  { key: 'nightMs', label: 'Đêm', tone: 'night' },
  { key: 'dayMs', label: 'Ngày', tone: 'day' },
  { key: 'voteMs', label: 'Bỏ phiếu', tone: 'vote' },
]

const REVEAL_TEXT = {
  true: 'Ai chết là cả làng biết vai ngay, ván dễ hơn.',
  false: 'Vai người chết giữ kín tới hết ván, không ai biết vừa treo cổ trúng ai.',
}

const formatSeconds = (total) => {
  const seconds = Math.round(total) || 0
  const minutes = Math.floor(seconds / 60)
  const rest = seconds % 60
  if (!minutes) return `${rest} giây`
  return rest ? `${minutes} phút ${rest} giây` : `${minutes} phút`
}

const groupFields = (fields) => {
  const known = new Set(GROUPS.flatMap((group) => group.keys))
  const rest = fields.filter((field) => !known.has(field.key))
  return [
    ...GROUPS.map((group) => ({ ...group, fields: group.keys.map((key) => fields.find((field) => field.key === key)).filter(Boolean) })),
    { title: 'Khác', note: '', fields: rest },
  ].filter((group) => group.fields.length > 0)
}

/** Thời gian (server lưu ms, ở đây nhập giây) và luật của Ma Sói. */
const WerewolfSettings = () => {
  const [fields, setFields] = useState([])
  const [draft, setDraft] = useState({})
  const [saved, setSaved] = useState({})
  const [optionFields, setOptionFields] = useState([])
  const [options, setOptions] = useState({})
  const [savedOptions, setSavedOptions] = useState({})
  const [status, setStatus] = useState('loading')
  const [saving, setSaving] = useState(false)

  const accept = useCallback((data) => {
    const seconds = Object.fromEntries(Object.entries(data.timings).map(([key, ms]) => [key, ms / 1000]))
    setFields(data.fields)
    setDraft(seconds)
    setSaved(seconds)
    setOptionFields(data.optionFields || [])
    setOptions(data.options || {})
    setSavedOptions(data.options || {})
    setStatus('ready')
  }, [])

  const load = useCallback(() => {
    setStatus('loading')
    getWerewolfSettings()
      .then(({ data }) => accept(data))
      .catch(() => setStatus('error'))
  }, [accept])

  useEffect(() => {
    load()
  }, [load])

  const save = async (payload, successText) => {
    setSaving(true)
    try {
      const { data } = await updateWerewolfSettings(payload)
      accept(data)
      message.success(successText)
    } catch (error) {
      message.error(error.response?.data?.message || 'Không lưu được cấu hình')
    } finally {
      setSaving(false)
    }
  }

  const pending = fields.filter((field) => draft[field.key] !== saved[field.key]).length
    + optionFields.filter((field) => options[field.key] !== savedOptions[field.key]).length
  const custom = fields.filter((field) => draft[field.key] !== field.defaultMs / 1000).length
    + optionFields.filter((field) => Boolean(options[field.key]) !== Boolean(field.defaultValue)).length
  const valid = fields.every((field) => Number.isFinite(draft[field.key]))
  const roundSeconds = ROUND.reduce((sum, part) => sum + (draft[part.key] || 0), 0)

  const submit = () => {
    const timings = Object.fromEntries(fields.map((field) => [field.key, Math.round(draft[field.key] * 1000)]))
    save({ timings, options }, 'Đã lưu. Thời gian áp dụng từ pha kế tiếp, luật áp dụng từ ván sau.')
  }

  const setField = (key, value) => setDraft((current) => ({ ...current, [key]: value }))
  const setOption = (key, value) => setOptions((current) => ({ ...current, [key]: value }))

  if (status !== 'ready') {
    return (
      <section className='mq-card ww'>
        <header className='mq-head'><h2 className='mq-head__title'>Ma Sói</h2></header>
        <div className='mq-empty'>
          {status === 'loading' ? 'Đang tải cấu hình…' : (
            <>
              <strong>Không tải được cấu hình Ma Sói</strong>
              <button type='button' className='mq-btn mq-btn--sm' onClick={load}>Thử lại</button>
            </>
          )}
        </div>
      </section>
    )
  }

  return (
    <section className='mq-card ww'>
      <header className='mq-head'>
        <div>
          <h2 className='mq-head__title'>Ma Sói</h2>
          <span className='mq-head__meta'>
            {custom > 0 ? `${custom} mục khác mặc định` : 'Tất cả đang ở giá trị mặc định'}
          </span>
        </div>
        <div className='mq-head__end'>
          <Popconfirm
            title='Đưa tất cả về mặc định?'
            description='Lưu ngay, không cần bấm Lưu thay đổi.'
            okText='Về mặc định'
            cancelText='Thôi'
            onConfirm={() => save({ reset: true }, 'Đã khôi phục mặc định')}
            overlayClassName='ad-pop'
          >
            <button type='button' className='mq-btn mq-btn--quiet' disabled={saving || (custom === 0 && pending === 0)}>Về mặc định</button>
          </Popconfirm>
        </div>
      </header>

      <div className='ww-round'>
        <p>Một vòng dài <b>{formatSeconds(roundSeconds)}</b></p>
        <div className='ww-round__bar' aria-hidden='true'>
          {ROUND.map((part) => (
            <span key={part.key} className={`is-${part.tone}`} style={{ flexGrow: draft[part.key] || 0 }}>{part.label}</span>
          ))}
        </div>
      </div>

      {groupFields(fields).map((group) => (
        <fieldset key={group.title} className='ww-group'>
          <legend>{group.title}{group.note && <span>{group.note}</span>}</legend>
          {group.fields.map((field) => {
            const fallback = field.defaultMs / 1000
            const changed = draft[field.key] !== fallback
            return (
              <div key={field.key} className={`ww-field${changed ? ' is-changed' : ''}`}>
                <label htmlFor={`ww-${field.key}`}>
                  {field.label}
                  <span>Từ {formatSeconds(field.min / 1000)} tới {formatSeconds(field.max / 1000)}</span>
                </label>
                {changed ? (
                  <button type='button' className='ww-field__reset' onClick={() => setField(field.key, fallback)}>
                    Về mặc định {formatSeconds(fallback)}
                  </button>
                ) : <span className='ww-field__same'>Mặc định</span>}
                <InputNumber
                  id={`ww-${field.key}`}
                  value={draft[field.key]}
                  min={field.min / 1000}
                  max={field.max / 1000}
                  step={5}
                  size='large'
                  addonAfter='giây'
                  onChange={(value) => setField(field.key, value)}
                />
              </div>
            )
          })}
        </fieldset>
      ))}

      {optionFields.length > 0 && (
        <fieldset className='ww-group'>
          <legend>Luật</legend>
          {optionFields.map((field) => {
            const on = Boolean(options[field.key])
            const changed = on !== Boolean(field.defaultValue)
            return (
              <div key={field.key} className={`ww-field${changed ? ' is-changed' : ''}`}>
                <label htmlFor={`ww-${field.key}`}>
                  {field.label}
                  {field.key === 'revealRoleOnDeath' && <span>{REVEAL_TEXT[on]}</span>}
                </label>
                {changed ? (
                  <button type='button' className='ww-field__reset' onClick={() => setOption(field.key, Boolean(field.defaultValue))}>
                    Về mặc định {field.defaultValue ? 'bật' : 'tắt'}
                  </button>
                ) : <span className='ww-field__same'>Mặc định</span>}
                <span className='ww-field__switch'>
                  <Switch id={`ww-${field.key}`} checked={on} onChange={(checked) => setOption(field.key, checked)} />
                </span>
              </div>
            )
          })}
        </fieldset>
      )}

      <footer className={`ww-save${pending > 0 ? ' is-pending' : ''}`}>
        <p>
          {pending > 0 && <b>{pending} thay đổi chưa lưu. </b>}
          Thời gian áp dụng từ pha kế tiếp, luật từ ván sau.
        </p>
        <button type='button' className='mq-btn mq-btn--quiet' disabled={!pending || saving} onClick={() => { setDraft(saved); setOptions(savedOptions) }}>Bỏ thay đổi</button>
        <button type='button' className='mq-btn mq-btn--go' disabled={!pending || !valid || saving} onClick={submit}>
          {saving ? 'Đang lưu…' : 'Lưu thay đổi'}
        </button>
      </footer>
    </section>
  )
}

export default WerewolfSettings
