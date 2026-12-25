import React, { useState } from 'react'
import { Tooltip } from 'antd'
import { useNavigate } from 'react-router-dom'
import Glyph from '../Brand/Glyph'
import ColumnResizer from './ColumnResizer'
import UserMenu from '../Auth/UserMenu'
import { setLuckyRainSlot } from '../LuckyRain/luckyRainSlot'
import WeatherHeader from '../Weather/WeatherHeader'
import { useTheme } from '../../contexts/ThemeContext'
import useColumnWidths from '../../hooks/useColumnWidths'
import '../../styles/shell.css'

/**
 * Khung dùng chung cho trang chủ và bảng điều khiển: topbar · sidebar · nội dung · cột phải · thanh phát.
 * Cột phải tự thu thành ngăn kéo khi màn hẹp hơn 1240px, mở bằng nút ở topbar.
 * Hai cột bên kéo được, `layoutKey` là tên bộ độ rộng được nhớ riêng trên từng trình duyệt.
 */
const AppShell = ({ layoutKey = 'home', subtitle = 'Iced Tea Team', center, sidebar, panel, panelLabel = 'Hoạt động', panelGlyph = 'activity', panelBadge = 0, player, style, className = '', children }) => {
  const { isDark, toggleTheme } = useTheme()
  const navigate = useNavigate()
  const [panelOpen, setPanelOpen] = useState(false)
  const columns = useColumnWidths(layoutKey, Boolean(panel))

  return (
    <div ref={columns.shellRef} className={`mq-shell${panel ? '' : ' mq-shell--no-panel'}${player ? ' has-player' : ''} ${className}`.trim()} style={{ ...style, ...columns.style }}>
      <header className='mq-topbar'>
        <button type='button' className='mq-brand' onClick={() => navigate('/')} aria-label='Musicque, về trang chủ'>
          <img src='/brand/favicon.svg' alt='' width='38' height='38' />
          <span className='mq-brand__text'>
            <strong>Musicque</strong>
            <span>{subtitle}</span>
          </span>
        </button>

        <div className='mq-topbar__center'>{center}</div>

        <div className='mq-topbar__actions'>
          <span className='mq-topbar__slot' ref={setLuckyRainSlot} />
          <WeatherHeader />
          <Tooltip title={isDark ? 'Giao diện sáng' : 'Giao diện tối'}>
            <button type='button' className='mq-iconbtn' onClick={toggleTheme} aria-label='Đổi giao diện sáng/tối'>
              <Glyph name={isDark ? 'sun' : 'moon'} size={19} weight={10} />
            </button>
          </Tooltip>
          {panel && (
            <button type='button' className='mq-iconbtn mq-topbar__panel-toggle' onClick={() => setPanelOpen((open) => !open)} aria-expanded={panelOpen} aria-label={panelLabel}>
              <Glyph name={panelGlyph} size={19} weight={10} />
              {panelBadge > 0 && <span className='mq-dotbadge' />}
            </button>
          )}
          <UserMenu />
        </div>
      </header>

      <aside className='mq-side'>{sidebar}</aside>
      <ColumnResizer {...columns.side} />

      <main className='mq-main'>{children}</main>

      {panel && (
        <>
          {panelOpen && <button type='button' className='mq-scrim' aria-label='Đóng ngăn bên' onClick={() => setPanelOpen(false)} />}
          <aside className={`mq-panel${panelOpen ? ' is-open' : ''}`}>{panel}</aside>
          {columns.panel && <ColumnResizer {...columns.panel} />}
        </>
      )}

      {player}
    </div>
  )
}

export default AppShell
