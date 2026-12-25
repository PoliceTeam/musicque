import React, { useEffect, useState } from 'react'
import { Button, Dropdown, Modal } from 'antd'
import { LogoutOutlined, PictureOutlined, CrownOutlined, EditOutlined, LockOutlined } from '@ant-design/icons'
import { useAuth } from '../../contexts/AuthContext'
import UserAvatar from '../Avatar/UserAvatar'
import Glyph from '../Brand/Glyph'
import { ANIMAL_AVATARS } from '../../constants/animalAvatars'
import CoreName from '../Core/CoreName'
import CoreMembershipModal from '../Core/CoreMembershipModal'
import ProfileNameModal from './ProfileNameModal'
import { useHandoffEntry } from './useHandoffEntry'
import ChangePasswordModal from './ChangePasswordModal'
import '../../styles/shell.css'
import './user-menu.css'

/**
 * Góc phải thanh trên cùng: chip tài khoản khi đã đăng nhập,
 * cặp nút Đăng ký / Đăng nhập khi còn là khách.
 */
const UserMenu = () => {
  const { user, isAdmin, logout, openAuthModal, displayName, balance, updateAvatar } = useAuth()
  const { targets, enter } = useHandoffEntry()
  const [avatarOpen, setAvatarOpen] = useState(false)
  const [selectedAvatar, setSelectedAvatar] = useState(user?.avatarId || 'cat')
  const [savingAvatar, setSavingAvatar] = useState(false)
  const [coreOpen, setCoreOpen] = useState(false)
  const [profileOpen, setProfileOpen] = useState(false)
  const [passwordOpen, setPasswordOpen] = useState(false)

  useEffect(() => {
    if (user?.avatarId) setSelectedAvatar(user.avatarId)
  }, [user?.avatarId])

  if (!user) {
    return (
      <div className='mq-user'>
        <button
          type='button'
          className='mq-btn mq-btn--quiet mq-account-btn'
          onClick={() => openAuthModal('register')}
        >
          Đăng ký
        </button>
        <button
          type='button'
          className='mq-btn mq-btn--go mq-account-btn'
          onClick={() => openAuthModal('login')}
        >
          Đăng nhập
        </button>
      </div>
    )
  }

  // "Bảng điều khiển" nằm ở SidebarNav — không lặp lại ở đây
  const items = [
    ...targets.map(target => ({ key: target, icon: target === 'musicque-farm' ? <img src='/brand/ice-city.webp' alt='' width={16} height={16} style={{ borderRadius: '50%' }} /> : undefined, label: target === 'musicque-farm' ? 'ICE City' : target, onClick: () => enter(target) })),
    { key: 'password', icon: <LockOutlined />, label: 'Đổi mật khẩu · Miễn phí', onClick: () => setPasswordOpen(true) },
    {
      key: 'profile',
      icon: <EditOutlined />,
      label: 'Đổi tên · 1.000 PC',
      onClick: () => setProfileOpen(true),
    },
    {
      key: 'core',
      icon: <CrownOutlined />,
      label: user.core?.active ? 'Tùy biến Core' : 'Mua Core · 250 PC',
      onClick: () => setCoreOpen(true),
    },
    {
      key: 'avatar',
      icon: <PictureOutlined />,
      label: 'Đổi avatar',
      onClick: () => setAvatarOpen(true),
    },
    {
      key: 'logout',
      icon: <LogoutOutlined />,
      label: 'Đăng xuất',
      onClick: logout,
    },
  ]

  const handleSaveAvatar = async () => {
    setSavingAvatar(true)
    const result = await updateAvatar(selectedAvatar)
    setSavingAvatar(false)

    if (result.ok) setAvatarOpen(false)
  }

  return (
    <div className='mq-user'>
      <span className='mq-coin' title='Số dư Polite Coins'>
        <img src='/dice/coin.png' alt='' width={22} height={22} draggable={false} />
        {Number(balance || 0).toLocaleString('vi-VN')}
        <small>PC</small>
      </span>
      <Dropdown menu={{ items }} trigger={['click']} placement='bottomRight'>
        <button type='button' className='mq-account' aria-label={`Tài khoản ${displayName}`} title={displayName}>
          <UserAvatar user={user} name={displayName} size={30} />
          <CoreName user={user} name={displayName} showBadge={false} className='mq-account__name' />
          {isAdmin && <span className='mq-account__role'>Admin</span>}
          <Glyph name='down' size={12} weight={15} />
        </button>
      </Dropdown>

      <Modal
        open={avatarOpen}
        title='Chọn avatar'
        onCancel={() => setAvatarOpen(false)}
        footer={[
          <Button key='cancel' onClick={() => setAvatarOpen(false)}>
            Hủy
          </Button>,
          <Button key='save' type='primary' loading={savingAvatar} onClick={handleSaveAvatar}>
            Lưu avatar
          </Button>,
        ]}
        width={680}
        centered
      >
        <div className='avatar-picker'>
          {ANIMAL_AVATARS.map((avatar) => (
            <button
              key={avatar.id}
              type='button'
              className={`avatar-picker__item${selectedAvatar === avatar.id ? ' is-selected' : ''}`}
              onClick={() => setSelectedAvatar(avatar.id)}
              aria-label={`Chọn avatar ${avatar.label}`}
            >
              <UserAvatar avatarId={avatar.id} name={avatar.label} size={56} />
              <span>{avatar.label}</span>
            </button>
          ))}
        </div>
      </Modal>
      <CoreMembershipModal open={coreOpen} onClose={() => setCoreOpen(false)} />
      <ProfileNameModal open={profileOpen} onClose={() => setProfileOpen(false)} />
      <ChangePasswordModal open={passwordOpen} onClose={() => setPasswordOpen(false)} />
    </div>
  )
}

export default UserMenu
