import React, { useState, useEffect } from 'react';
import { message } from 'antd';
import { LikeOutlined, LikeFilled, DislikeOutlined, DislikeFilled } from '@ant-design/icons';
import { getDailyIdioms, voteIdiom } from '../../services/api';
import { useAuth } from '../../contexts/AuthContext';
import Glyph from '../Brand/Glyph';
import './DailyIdiom.css';

/** "Chân lý ngày mới": một câu tĩnh, một dòng (dài thì hai), kèm thích / không thích. */
const DailyIdiom = () => {
  const { isAuthenticated, requireAuth } = useAuth();
  // idiom = 1 câu (object {id,text,likes,dislikes,myVote}) chọn ngẫu nhiên trong 8 câu của ngày
  const [idiom, setIdiom] = useState(null);
  const [failed, setFailed] = useState(false);
  const [voting, setVoting] = useState(false);

  useEffect(() => {
    let cancelled = false;

    getDailyIdioms()
      .then(({ data }) => {
        if (cancelled) return;
        const list = Array.isArray(data.idioms) ? data.idioms : [];
        if (list.length === 0) {
          setFailed(true);
          return;
        }
        // Random 1 trong 8 câu mỗi lượt truy cập trang
        setIdiom(list[Math.floor(Math.random() * list.length)]);
      })
      .catch(() => {
        if (!cancelled) setFailed(true);
      });

    return () => {
      cancelled = true;
    };
    // Chỉ random 1 lần mỗi lượt truy cập
  }, []);

  const handleVote = (value) => {
    if (!idiom || voting) return;
    if (!requireAuth('Đăng nhập để đánh giá câu nói của ngày.')) return;
    // Bấm lại đúng nút đang chọn = bỏ vote
    const nextValue = idiom.myVote === value ? 0 : value;

    setVoting(true);
    voteIdiom(idiom.id, nextValue)
      .then(({ data }) => {
        setIdiom((prev) => ({
          ...prev,
          likes: data.likes,
          dislikes: data.dislikes,
          myVote: data.myVote,
        }));
      })
      .catch(() => message.error('Không lưu được đánh giá'))
      .finally(() => setVoting(false));
  };

  // Chưa có dữ liệu hoặc API lỗi → không render gì, không làm vỡ trang chủ
  if (failed || !idiom) return null;

  // Câu trong data có thể xuống dòng (\n). Để đọc liền một dòng: thay bằng dấu phẩy,
  // nhưng bỏ qua nếu vế trước đã kết thúc bằng dấu câu để tránh "ai., Uống".
  const text = (idiom.text || '')
    .replace(/\s*\n\s*/g, (m, offset, str) =>
      /[.,;:!?…]/.test(str[offset - 1]) ? ' ' : ', '
    )
    .replace(/\s+/g, ' ')
    .trim();

  return (
    <div className='mq-card daily-idiom' role='note' aria-label='Chân lý ngày mới'>
      <Glyph name='quote' size={18} weight={11} />
      <span className='daily-idiom__label'>Chân lý ngày mới</span>
      <p className='daily-idiom__text' title={text}>{text}</p>
      <div className='daily-idiom__vote'>
        <button
          type='button'
          className={`daily-idiom__vote-btn${idiom.myVote === 1 ? ' is-active' : ''}`}
          onClick={() => handleVote(1)}
          disabled={voting}
          title={isAuthenticated ? 'Thích câu này' : 'Đăng nhập để đánh giá'}
          aria-label='Thích'
        >
          {idiom.myVote === 1 ? <LikeFilled /> : <LikeOutlined />}
          <span className='daily-idiom__vote-count'>{idiom.likes}</span>
        </button>
        <button
          type='button'
          className={`daily-idiom__vote-btn${idiom.myVote === -1 ? ' is-active-down' : ''}`}
          onClick={() => handleVote(-1)}
          disabled={voting}
          title={isAuthenticated ? 'Không thích câu này' : 'Đăng nhập để đánh giá'}
          aria-label='Không thích'
        >
          {idiom.myVote === -1 ? <DislikeFilled /> : <DislikeOutlined />}
          <span className='daily-idiom__vote-count'>{idiom.dislikes}</span>
        </button>
      </div>
    </div>
  );
};

export default DailyIdiom;
