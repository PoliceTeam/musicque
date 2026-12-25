import React, { useCallback, useContext, useEffect, useLayoutEffect, useRef, useState } from 'react'
import { Image, Input, Spin, message as toastMessage } from 'antd'
import { useAuth } from '../../contexts/AuthContext'
import { PlaylistContext } from '../../contexts/PlaylistContext'
import { getChatMessages, getStoredToken, uploadChatImage } from '../../services/api'
import {
  CHAT_MESSAGE_MAX_LENGTH,
  getPastedImageFile,
  insertAtCursor,
  prepareChatImage,
  resolveChatImageSrc,
} from '../../utils/chatMedia'
import UserAvatar from '../Avatar/UserAvatar'
import Glyph from '../Brand/Glyph'
import PoliteMark from '../Brand/PoliteMark'
import CoreName from '../Core/CoreName'
import { getCoreClassName } from '../Core/coreIdentity'
import PenIcon from '../Social/PenIcon'
import ChatEmojiPicker from './ChatEmojiPicker'
import './chat.css'

// Tin liên tiếp của cùng một người trong khoảng này gộp thành một cụm (một avatar, một tên).
const GROUP_GAP_MS = 5 * 60_000
const NEAR_BOTTOM_PX = 80

const formatTime = (value) =>
  new Intl.DateTimeFormat('vi-VN', {
    hour: '2-digit',
    minute: '2-digit',
  }).format(new Date(value))

const createClientMessageId = () => {
  if (globalThis.crypto?.randomUUID) return globalThis.crypto.randomUUID()
  return `${Date.now()}:${Math.random().toString(36).slice(2)}`
}

const getAuthorId = (message) => message.user?._id || message.userId || message.username || 'unknown'

const getMessageKeys = (message) => {
  const keys = []
  if (message._id) keys.push(`id:${message._id}`)
  if (message.clientMessageId) {
    keys.push(`client:${message.sessionId}:${getAuthorId(message)}:${message.clientMessageId}`)
  }
  if (!keys.length) {
    keys.push(`fallback:${message.createdAt}:${message.content || ''}:${message.imageUrl || ''}`)
  }
  return keys
}

const mergeMessages = (current, incoming) => {
  const seen = new Set(current.flatMap(getMessageKeys))
  const next = [...current]

  incoming.forEach((message) => {
    const keys = getMessageKeys(message)
    if (!keys.some((key) => seen.has(key))) {
      keys.forEach((key) => seen.add(key))
      next.push(message)
    }
  })

  return next
}

const isSameGroup = (a, b) =>
  Boolean(a && b) &&
  String(getAuthorId(a)) === String(getAuthorId(b)) &&
  Math.abs(new Date(b.createdAt) - new Date(a.createdAt)) < GROUP_GAP_MS

/** onIncoming(message): gọi một lần cho mỗi tin mới của người khác (đã khử trùng). */
const ChatBox = ({ className = '', onIncoming }) => {
  const [messages, setMessages] = useState([])
  const [messageInput, setMessageInput] = useState('')
  const [pendingImage, setPendingImage] = useState(null)
  const [loadingHistory, setLoadingHistory] = useState(false)
  const [sending, setSending] = useState(false)
  const [missed, setMissed] = useState(0)
  const scrollRef = useRef(null)
  const listRef = useRef(null)
  const nearBottomRef = useRef(true)
  const shownCountRef = useRef(0)
  const knownKeysRef = useRef(new Set())
  const viewerRef = useRef({ userId: null, onIncoming: null })
  const lastSubmitRef = useRef(null)
  const sendingRef = useRef(false)
  const inputRef = useRef(null)
  const fileInputRef = useRef(null)
  const { currentSession, socket } = useContext(PlaylistContext)
  const { isAuthenticated, openAuthModal, user } = useAuth()

  const sessionId = currentSession?._id
  const canSend = isAuthenticated && Boolean(socket) && Boolean(sessionId)
  const trimmedInput = messageInput.trim()
  const hasDraft = Boolean(trimmedInput || pendingImage)

  useEffect(() => {
    viewerRef.current = { userId: user?._id, onIncoming }
  }, [user?._id, onIncoming])

  useEffect(() => {
    setMessages([])
    knownKeysRef.current = new Set()
    if (!sessionId) return undefined

    const controller = new AbortController()
    setLoadingHistory(true)

    getChatMessages(sessionId, { limit: 50 }, { signal: controller.signal })
      .then((response) => {
        const history = response.data.messages || []
        history.flatMap(getMessageKeys).forEach((key) => knownKeysRef.current.add(key))
        // Tin đến trong lúc đang tải lịch sử vẫn được giữ lại phía sau.
        setMessages((current) => mergeMessages(history, current))
      })
      .catch((error) => {
        if (error.name === 'CanceledError' || error.code === 'ERR_CANCELED') return
        toastMessage.error(error.response?.data?.message || 'Không tải được lịch sử chat')
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoadingHistory(false)
      })

    return () => controller.abort()
  }, [sessionId])

  useEffect(() => {
    if (!socket || !sessionId) return undefined

    const handleMessage = (message) => {
      if (message.sessionId?.toString() !== sessionId.toString()) return
      const keys = getMessageKeys(message)
      const known = knownKeysRef.current
      if (keys.some((key) => known.has(key))) return
      keys.forEach((key) => known.add(key))
      setMessages((current) => mergeMessages(current, [message]))
      const viewer = viewerRef.current
      if (String(getAuthorId(message)) !== String(viewer.userId)) viewer.onIncoming?.(message)
    }

    const handleError = (payload) => {
      toastMessage.warning(payload?.message || 'Không gửi được tin nhắn')
    }

    // Mất mạng rồi nối lại là một socket mới phía server, phải vào lại phòng mới nhận được tin.
    const join = () => socket.emit('chat:join', { sessionId })
    join()
    socket.on('connect', join)
    socket.on('chat:message', handleMessage)
    socket.on('chat:error', handleError)

    return () => {
      socket.emit('chat:leave', { sessionId })
      socket.off('connect', join)
      socket.off('chat:message', handleMessage)
      socket.off('chat:error', handleError)
    }
  }, [socket, sessionId])

  // Cuộn trong khung chat bằng scrollTop; scrollIntoView kéo theo cả trang.
  const scrollToEnd = useCallback((behavior = 'auto') => {
    const scroller = scrollRef.current
    if (!scroller) return
    nearBottomRef.current = true
    setMissed(0)
    if (scroller.scrollTo) scroller.scrollTo({ top: scroller.scrollHeight, behavior })
    else scroller.scrollTop = scroller.scrollHeight
  }, [])

  const handleScroll = () => {
    const { scrollHeight, scrollTop, clientHeight } = scrollRef.current
    nearBottomRef.current = scrollHeight - scrollTop - clientHeight < NEAR_BOTTOM_PX
    if (nearBottomRef.current && missed) setMissed(0)
  }

  useLayoutEffect(() => {
    const fresh = messages.slice(shownCountRef.current)
    const firstLoad = shownCountRef.current === 0
    shownCountRef.current = messages.length
    if (!fresh.length) return
    const { userId } = viewerRef.current
    const fromOthers = fresh.filter((message) => String(getAuthorId(message)) !== String(userId)).length
    // Đang đọc tin cũ thì không giật khung xuống, chỉ báo có tin mới; tin mình vừa gửi thì luôn xem được.
    if (firstLoad || nearBottomRef.current || fromOthers < fresh.length) scrollToEnd()
    else setMissed((count) => count + fromOthers)
  }, [messages, scrollToEnd])

  // Ảnh tải xong hoặc ô nhập cao lên làm khung đổi cỡ: đang ở cuối thì bám cuối.
  const hasList = messages.length > 0
  useEffect(() => {
    if (!hasList || typeof ResizeObserver === 'undefined') return undefined
    const observer = new ResizeObserver(() => {
      const scroller = scrollRef.current
      if (scroller && nearBottomRef.current) scroller.scrollTop = scroller.scrollHeight
    })
    observer.observe(scrollRef.current)
    observer.observe(listRef.current)
    return () => observer.disconnect()
  }, [hasList])

  const getTextarea = () => inputRef.current?.resizableTextArea?.textArea

  const attachImageFile = async (file) => {
    if (!file) return
    try {
      const prepared = await prepareChatImage(file)
      setPendingImage(prepared)
    } catch (error) {
      toastMessage.warning(error.message || 'Không gắn được ảnh')
    }
  }

  const handlePaste = (event) => {
    const file = getPastedImageFile(event.clipboardData)
    if (!file) return
    event.preventDefault()
    attachImageFile(file)
  }

  const handleDrop = (event) => {
    const file = [...(event.dataTransfer?.files || [])].find((item) => item.type?.startsWith('image/'))
    if (!file) return
    event.preventDefault()
    attachImageFile(file)
  }

  const insertEmoji = (emoji) => {
    const textarea = getTextarea()
    const start = textarea?.selectionStart ?? messageInput.length
    const end = textarea?.selectionEnd ?? start
    const next = insertAtCursor(messageInput, emoji, start, end)
    setMessageInput(next.value)
    requestAnimationFrame(() => {
      textarea?.focus()
      textarea?.setSelectionRange(next.cursor, next.cursor)
    })
  }

  const handleSendMessage = async () => {
    if (!isAuthenticated) {
      openAuthModal('login', 'Đăng nhập để trò chuyện trong phiên phát nhạc.')
      return
    }

    if (!hasDraft) return

    if (!socket || !sessionId) {
      toastMessage.warning('Chưa có phiên chat đang mở')
      return
    }

    const signature = `${sessionId}:${trimmedInput}:${pendingImage?.name || ''}:${pendingImage?.dataUrl?.slice(-24) || ''}`
    const now = Date.now()
    if (
      lastSubmitRef.current?.signature === signature &&
      now - lastSubmitRef.current.sentAt < 750
    ) {
      return
    }

    if (sendingRef.current) return
    sendingRef.current = true
    setSending(true)

    try {
      let imageUrl
      if (pendingImage?.dataUrl) {
        const response = await uploadChatImage(pendingImage.dataUrl)
        imageUrl = response.data?.url
        if (!imageUrl) {
          throw new Error('Không tải được ảnh')
        }
      }

      const clientMessageId = createClientMessageId()
      lastSubmitRef.current = { signature, sentAt: Date.now(), clientMessageId }

      socket.emit('chat:message', {
        sessionId,
        content: trimmedInput,
        imageUrl,
        token: getStoredToken(),
        clientMessageId,
      })

      setMessageInput('')
      setPendingImage(null)
    } catch (error) {
      toastMessage.error(error.response?.data?.message || error.message || 'Không gửi được tin nhắn')
    } finally {
      sendingRef.current = false
      setSending(false)
    }
  }

  const handleKeyDown = (event) => {
    if (event.key === 'Enter' && !event.shiftKey) {
      event.preventDefault()
      handleSendMessage()
    }
  }

  const renderMessage = (chatMessage, index) => {
    const author = chatMessage.user || {}
    const authorName = chatMessage.displayName || author.displayName || chatMessage.username
    const isMine = Boolean(user?._id) && String(getAuthorId(chatMessage)) === String(user._id)
    const isFirst = !isSameGroup(messages[index - 1], chatMessage)
    const isLast = !isSameGroup(chatMessage, messages[index + 1])
    const imageSrc = resolveChatImageSrc(chatMessage.imageUrl)
    const time = formatTime(chatMessage.createdAt)

    return (
      <article
        key={chatMessage._id || `${chatMessage.createdAt}:${chatMessage.content}:${chatMessage.imageUrl || ''}`}
        className={getCoreClassName(
          author.core,
          `chat__msg${isMine ? ' is-mine' : ''}${isFirst ? ' is-first' : ''}${isLast ? ' is-last' : ''}`,
        )}
      >
        {isFirst && (
          <header className='chat__meta'>
            {!isMine && (
              <>
                <UserAvatar user={author} name={authorName} avatarId={chatMessage.avatarId || author.avatarId} size={28} className='chat__avatar' />
                <CoreName user={author} name={authorName} className='chat__author' />
                {chatMessage.role === 'admin' && <span className='chat__role'>Admin</span>}
              </>
            )}
            <time dateTime={chatMessage.createdAt}>{time}</time>
          </header>
        )}
        {chatMessage.content ? <p className='chat__bubble' title={`${isMine ? 'Bạn' : authorName} · ${time}`}>{chatMessage.content}</p> : null}
        {imageSrc ? <Image className='chat__photo' src={imageSrc} alt='Ảnh chat' preview={{ mask: 'Xem ảnh' }} /> : null}
      </article>
    )
  }

  return (
    <div className={`chat ${className}`.trim()}>
      <div className='chat__scroll' ref={scrollRef} onScroll={handleScroll}>
        {!currentSession ? (
          <div className='mq-empty chat__state'>
            <PoliteMark size={40} />
            <strong>Chưa có phiên phát nhạc</strong>
            <span>Phòng chat mở cùng phiên. Khi admin bắt đầu phiên, bạn nhắn cả phòng ngay tại đây.</span>
          </div>
        ) : loadingHistory && !messages.length ? (
          <div className='chat__state chat__state--loading' role='status'>
            <Spin size='small' />
            <span>Đang tải tin nhắn</span>
          </div>
        ) : messages.length === 0 ? (
          <div className='mq-empty chat__state'>
            <PoliteMark size={40} />
            <strong>Phòng còn im ắng</strong>
            <span>Nhắn câu đầu tiên, hoặc khoe bài bạn vừa thêm vào hàng chờ.</span>
          </div>
        ) : (
          <div className='chat__list' ref={listRef} role='log' aria-label='Tin nhắn trong phiên'>
            {messages.map(renderMessage)}
          </div>
        )}
      </div>

      {currentSession && (
        <div
          className='chat__composer'
          onDragOver={(event) => {
            if ([...(event.dataTransfer?.items || [])].some((item) => item.type?.startsWith('image/'))) {
              event.preventDefault()
            }
          }}
          onDrop={handleDrop}
        >
          {missed > 0 && (
            <button type='button' className='chat__jump' onClick={() => scrollToEnd('smooth')}>
              <Glyph name='down' size={14} />
              {missed} tin mới
            </button>
          )}

          {!isAuthenticated ? (
            <button
              type='button'
              className='mq-btn chat__login'
              onClick={() => openAuthModal('login', 'Đăng nhập để trò chuyện trong phiên phát nhạc.')}
            >
              Đăng nhập để trò chuyện
            </button>
          ) : (
            <div className='chat__box'>
              {pendingImage ? (
                <div className='chat__pending'>
                  <img src={pendingImage.dataUrl} alt={pendingImage.name} />
                  <span title={pendingImage.name}>{pendingImage.name}</span>
                  <button type='button' className='chat__tool' aria-label='Gỡ ảnh' onClick={() => setPendingImage(null)}>
                    <Glyph name='close' size={15} />
                  </button>
                </div>
              ) : null}
              <div className='chat__row'>
                <ChatEmojiPicker onSelect={insertEmoji} trigger={<PenIcon name='smile' />} />
                <Input.TextArea
                  ref={inputRef}
                  className='chat__input'
                  variant='borderless'
                  value={messageInput}
                  onChange={(event) => setMessageInput(event.target.value)}
                  onKeyDown={handleKeyDown}
                  onPaste={handlePaste}
                  placeholder='Nhắn tin…'
                  aria-label='Tin nhắn'
                  autoSize={{ minRows: 1, maxRows: 4 }}
                  maxLength={CHAT_MESSAGE_MAX_LENGTH}
                />
                <input
                  ref={fileInputRef}
                  type='file'
                  accept='image/jpeg,image/png,image/gif,image/webp'
                  hidden
                  onChange={(event) => {
                    const file = event.target.files?.[0]
                    event.target.value = ''
                    attachImageFile(file)
                  }}
                />
                <button type='button' className='chat__tool' aria-label='Gắn ảnh' title='Gắn ảnh (hoặc dán vào ô nhập)' onClick={() => fileInputRef.current?.click()}>
                  <PenIcon name='image' />
                </button>
                <button
                  type='button'
                  className='chat__send'
                  onClick={handleSendMessage}
                  disabled={!hasDraft || !canSend || sending}
                  aria-busy={sending}
                  aria-label='Gửi tin nhắn'
                >
                  <Glyph name='arrows' size={17} weight={13} />
                </button>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  )
}

export default ChatBox
