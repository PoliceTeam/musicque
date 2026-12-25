import React from 'react'
import ChatBox from '../Chat/ChatBox'
import '../../styles/social.css'

/** Trò chuyện ở cuối sidebar: chiếm hết phần chiều cao còn lại của cột trái. */
const ChatCard = () => (
  <section className='mq-card chat-card' aria-label='Trò chuyện'>
    <h2 className='chat-card__title'>Trò chuyện</h2>
    <ChatBox />
  </section>
)

export default ChatCard
