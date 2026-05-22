import React, { useState, useEffect, useCallback } from 'react';
import Card from './Card';

export default function App() {
  const [items, setItems] = useState([]);
  const [search, setSearch] = useState('');
  const [settings, setSettings] = useState(null);
  const [showSettings, setShowSettings] = useState(false);

  const loadItems = useCallback(async () => {
    const data = await window.clipboardAPI.getAll(search || null);
    setItems(data);
  }, [search]);

  useEffect(() => {
    loadItems();
  }, [loadItems]);

  useEffect(() => {
    if (window.clipboardAPI.onNewItem) {
      window.clipboardAPI.onNewItem(() => {
        loadItems();
      });
    }
  }, [loadItems]);

  useEffect(() => {
    window.clipboardAPI.getSettings().then(setSettings);
  }, []);

  const handleTogglePin = async (id) => {
    await window.clipboardAPI.togglePin(id);
    loadItems();
  };

  const handleDelete = async (id) => {
    await window.clipboardAPI.deleteItem(id);
    loadItems();
  };

  const handleCopy = async (id) => {
    await window.clipboardAPI.copyToClipboard(id);
  };

  const handleSaveSettings = async (newSettings) => {
    await window.clipboardAPI.saveSettings(newSettings);
    setSettings(newSettings);
    setShowSettings(false);
  };

  return (
    <div className="app">
      {/* 顶部栏 */}
      <div className="top-bar">
        <input
          className="search-input"
          type="text"
          placeholder="搜索历史记录..."
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />
        <button
          className="settings-btn"
          onClick={() => setShowSettings(!showSettings)}
          title="设置"
        >
          &#9881;
        </button>
      </div>

      {/* 设置面板 */}
      {showSettings && (
        <div className="settings-panel">
          <h3>存储期限</h3>
          <div className="retention-options">
            {[1, 3, 5].map((days) => (
              <label key={days} className="retention-option">
                <input
                  type="radio"
                  name="retention"
                  checked={settings?.retentionDays === days}
                  onChange={() => handleSaveSettings({ retentionDays: days })}
                />
                <span>{days} 天</span>
              </label>
            ))}
          </div>
        </div>
      )}

      {/* 卡片列表 */}
      <div className="card-list">
        {items.length === 0 ? (
          <div className="empty-state">
            <div className="empty-icon">&#128203;</div>
            <p>暂无历史记录</p>
            <p className="empty-hint">复制文字或图片后会自动出现在这里</p>
          </div>
        ) : (
          items.map((item) => (
            <Card
              key={item.id}
              item={item}
              onCopy={() => handleCopy(item.id)}
              onTogglePin={() => handleTogglePin(item.id)}
              onDelete={() => handleDelete(item.id)}
            />
          ))
        )}
      </div>
    </div>
  );
}
