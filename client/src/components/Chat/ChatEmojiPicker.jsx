import React, { useEffect, useRef, useState } from 'react'

const CHAT_EMOJIS = [
  '😀', '😃', '😄', '😁', '😆', '😅', '😂', '🤣',
  '😊', '😇', '🙂', '😉', '😍', '🥰', '😘', '😋',
  '😜', '🤪', '🤗', '🤭', '🤫', '🤔', '😐', '😏',
  '😒', '🙄', '😬', '😔', '😪', '😴', '😷', '🤒',
  '🥵', '🥶', '🤯', '🥳', '😎', '🤓', '😕', '🙁',
  '😮', '😲', '😳', '🥺', '😢', '😭', '😱', '😤',
  '😡', '🤬', '💀', '💩', '🤡', '👻', '👀', '👋',
  '👍', '👎', '👌', '✌️', '🤞', '🤟', '👏', '🙏',
  '💪', '🔥', '✨', '⭐', '💯', '🎉', '❤️', '🧡',
  '💛', '💚', '💙', '💜', '🖤', '🤍', '💔', '💕',
  '🎵', '🎶', '☕', '🍕', '🍜', '🍺', '🧋', '🍰',
]

/** Dùng chung cho chat phiên nhạc và chat bàn Tiến lên. trigger: hình trên nút mở bảng. */
const ChatEmojiPicker = ({ disabled, onSelect, trigger = '😊' }) => {
  const [open, setOpen] = useState(false)
  const rootRef = useRef(null)

  useEffect(() => {
    if (!open) return undefined

    const handlePointerDown = (event) => {
      if (rootRef.current?.contains(event.target)) return
      setOpen(false)
    }

    const handleKeyDown = (event) => {
      if (event.key === 'Escape') setOpen(false)
    }

    document.addEventListener('mousedown', handlePointerDown)
    document.addEventListener('keydown', handleKeyDown)
    return () => {
      document.removeEventListener('mousedown', handlePointerDown)
      document.removeEventListener('keydown', handleKeyDown)
    }
  }, [open])

  return (
    <div className="chat-emoji" ref={rootRef}>
      {open ? (
        <div className="chat-emoji-picker" role="listbox" aria-label="Danh sách emoji">
          {CHAT_EMOJIS.map((emoji) => (
            <button
              key={emoji}
              type="button"
              className="chat-emoji-picker__item"
              aria-label={emoji}
              onClick={() => {
                onSelect(emoji)
                setOpen(false)
              }}
            >
              {emoji}
            </button>
          ))}
        </div>
      ) : null}
      <button
        type="button"
        className="chat-room__tool"
        disabled={disabled}
        aria-label="Chọn emoji"
        aria-expanded={open}
        title="Emoji"
        onClick={() => {
          if (disabled) return
          setOpen((current) => !current)
        }}
      >
        {trigger}
      </button>
    </div>
  )
}

export default ChatEmojiPicker
