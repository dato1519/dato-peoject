import React, { useState } from 'react';

function formatTime(isoString) {
  const date = new Date(isoString);
  const now = new Date();
  const diffMs = now - date;
  const diffMin = Math.floor(diffMs / 60000);
  const diffHour = Math.floor(diffMs / 3600000);

  if (diffMin < 1) return '刚刚';
  if (diffMin < 60) return `${diffMin} 分钟前`;
  if (diffHour < 24) return `${diffHour} 小时前`;

  const month = date.getMonth() + 1;
  const day = date.getDate();
  const hour = String(date.getHours()).padStart(2, '0');
  const min = String(date.getMinutes()).padStart(2, '0');
  return `${month}/${day} ${hour}:${min}`;
}

export default function Card({ item, onCopy, onTogglePin, onDelete }) {
  const [copied, setCopied] = useState(false);
  const [enlarged, setEnlarged] = useState(false);

  const handleCopy = () => {
    onCopy();
    setCopied(true);
    setTimeout(() => setCopied(false), 600);
  };

  return (
    <>
      <div className={`card ${item.pinned ? 'pinned' : ''} ${copied ? 'copied' : ''}`}>
        <div className="card-content">
          {item.type === 'text' ? (
            <div className="card-text">{item.content}</div>
          ) : (
            <img
              className="card-image"
              src={`file://${item.content}`}
              alt="剪贴板图片"
              onClick={() => setEnlarged(true)}
            />
          )}
        </div>

        <div className="card-footer">
          <span className="card-time">{formatTime(item.created_at)}</span>
          <div className="card-actions">
            <button className="card-btn" onClick={handleCopy}>复制</button>
            <button
              className={`card-btn pin-btn ${item.pinned ? 'active' : ''}`}
              onClick={onTogglePin}
            >
              {item.pinned ? '取消置顶' : '置顶'}
            </button>
            <button className="card-btn del-btn" onClick={onDelete}>删除</button>
          </div>
        </div>
      </div>

      {/* 图片放大浮层 */}
      {enlarged && (
        <div className="image-overlay" onClick={() => setEnlarged(false)}>
          <img
            className="image-enlarged"
            src={`file://${item.content}`}
            alt="查看大图"
          />
        </div>
      )}
    </>
  );
}
