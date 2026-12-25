import React from 'react'
import { useNavigate, useLocation } from 'react-router-dom'
import { useAuth } from '../../contexts/AuthContext'
import Glyph from '../Brand/Glyph'

/**
 * Điều hướng chính ở đầu sidebar, dùng chung cho trang chủ và bảng điều khiển để admin nhảy qua lại một chạm.
 *
 * actions: mục mở lớp phủ thay vì chuyển trang — [{ key, glyph, label, onClick, active }].
 */
const SidebarNav = ({ actions = [] }) => {
  const { isAdmin } = useAuth()
  const { pathname } = useLocation()
  const navigate = useNavigate()

  const links = [
    { path: '/', glyph: 'home', label: 'Trang chủ' },
    { path: '/workspace', glyph: 'workspace', label: 'Workspace', tag: 'Beta' },
    ...(isAdmin ? [{ path: '/admin', glyph: 'admin', label: 'Bảng điều khiển' }] : []),
  ]

  return (
    <nav className='mq-nav' aria-label='Điều hướng chính'>
      {links.map((link) => (
        <button
          key={link.path}
          type='button'
          className={`mq-nav__item${pathname === link.path ? ' is-active' : ''}`}
          aria-current={pathname === link.path ? 'page' : undefined}
          onClick={() => navigate(link.path)}
          title={link.label}
        >
          <Glyph name={link.glyph} size={20} weight={11} />
          <span className='mq-nav__label'>{link.label}</span>
          {link.tag && <span className='mq-nav__tag'>{link.tag}</span>}
        </button>
      ))}
      {actions.map((action) => (
        <button key={action.key} type='button' className={`mq-nav__item${action.active ? ' is-active' : ''}`} onClick={action.onClick} title={action.label}>
          <Glyph name={action.glyph} size={20} weight={11} />
          <span className='mq-nav__label'>{action.label}</span>
        </button>
      ))}
    </nav>
  )
}

export default SidebarNav
