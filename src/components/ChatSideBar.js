import React, { useState, useEffect, useContext, useRef } from 'react';
import { AuthContext } from '../context/AuthContext';
import { useChat } from '../context/ChatContext';
import { Form, Button, Alert } from 'react-bootstrap';
import { FaTimes, FaComments } from 'react-icons/fa';
import axios from 'axios';
import { HubConnectionBuilder, HubConnectionState } from '@microsoft/signalr';

const ChatSideBar = () => {
  const { user } = useContext(AuthContext);
  const { isChatOpen, toggleChat, selectedChat, setSelectedChat } = useChat();

  const [chats, setChats] = useState([]); // Список чатов
  const [chatMessages, setChatMessages] = useState([]); // Сообщения в текущем чате
  const [newMessage, setNewMessage] = useState(''); // Текст нового сообщения
  const [chatError, setChatError] = useState(null); // Ошибки чата
  const [connection, setConnection] = useState(null); // SignalR соединение
  const [lastMessageId, setLastMessageId] = useState(null); // ID последнего загруженного сообщения

  const messagesEndRef = useRef(null);

  // Функция для прокрутки к последнему сообщению
  const scrollToBottom = () => {
    if (messagesEndRef.current) {
      messagesEndRef.current.scrollIntoView({ behavior: 'smooth' });
    }
  };

  // Инициализация SignalR соединения
  useEffect(() => {
    if (!user) return;

    const newConnection = new HubConnectionBuilder()
      .withUrl('http://localhost:5000/chatHub', {
        accessTokenFactory: () => user.token,
      })
      .withAutomaticReconnect({
        nextRetryDelayInMilliseconds: (retryContext) => {
          console.log('SignalR reconnect attempt:', retryContext.previousRetryCount);
          return Math.min(1000 * retryContext.previousRetryCount, 10000);
        },
      })
      .build();

    setConnection(newConnection);

    return () => {
      if (newConnection && newConnection.state !== HubConnectionState.Disconnected) {
        newConnection.stop().then(() => {
          console.log('SignalR connection stopped for user:', user.id, user.role);
        });
      }
    };
  }, [user]);

  // Настройка SignalR соединения и обработка входящих сообщений
  useEffect(() => {
    if (!connection) return;

    if (connection.state === HubConnectionState.Disconnected) {
      connection
        .start()
        .then(() => {
          console.log('Connected to SignalR for user:', user.id, user.role);

          connection.invoke('JoinGroup', user.id.toString()).catch((err) => {
            console.error('Error joining SignalR group:', err);
            setChatError('Не удалось подключиться к группе чата.');
          });

          connection.on('ReceiveMessage', (message) => {
            console.log('Received message via SignalR:', message);

            // Проверяем, относится ли сообщение к текущему чату
            const isMessageForCurrentChat =
              selectedChat &&
              ((message.senderId === user.id && message.senderType === user.role && message.receiverId === selectedChat.receiverId && message.receiverType === selectedChat.receiverType) ||
               (message.receiverId === user.id && message.receiverType === user.role && message.senderId === selectedChat.receiverId && message.senderType === selectedChat.receiverType));

            if (isMessageForCurrentChat) {
              setChatMessages((prevMessages) => {
                const messageExists = prevMessages.some((msg) => msg.id === message.id);
                if (!messageExists) {
                  console.log('Adding new message to current chat:', message);
                  const updatedMessages = [...prevMessages, message];
                  setLastMessageId(message.id); // Обновляем lastMessageId
                  return updatedMessages;
                }
                console.log('Message already exists in chat:', message);
                return prevMessages;
              });
            }

            // Обновляем список чатов
            const chatReceiverId = message.senderType === user.role ? message.receiverId : message.senderId;
            const chatReceiverType = message.senderType === user.role ? message.receiverType : message.senderType;
            const chatReceiverName = message.senderType === user.role ? message.receiverName : message.senderName;

            setChats((prevChats) => {
              const chatExists = prevChats.some(
                (chat) => chat.receiverId === chatReceiverId && chat.receiverType === chatReceiverType
              );

              if (chatExists) {
                return prevChats.map((chat) =>
                  chat.receiverId === chatReceiverId && chat.receiverType === chatReceiverType
                    ? { ...chat, lastMessage: message.content }
                    : chat
                );
              } else {
                return [
                  ...prevChats,
                  {
                    receiverId: chatReceiverId,
                    receiverType: chatReceiverType,
                    receiverName: chatReceiverName || 'Неизвестный пользователь',
                    lastMessage: message.content,
                  },
                ];
              }
            });
          });

          connection.onclose((error) => {
            console.log('SignalR connection closed:', error);
            setChatError('Соединение с чатом разорвано. Пытаемся переподключиться...');
          });

          connection.onreconnected((connectionId) => {
            console.log('SignalR reconnected with connection ID:', connectionId);
            setChatError(null);
          });

          connection.onreconnecting((error) => {
            console.log('SignalR reconnecting:', error);
            setChatError('Переподключение к чату...');
          });
        })
        .catch((err) => {
          console.error('SignalR Connection Error:', err);
          setChatError('Не удалось подключиться к чату в реальном времени.');
        });
    }

    return () => {
      if (connection.state !== HubConnectionState.Disconnected) {
        connection.stop().then(() => {
            if(user) {
          console.log('SignalR connection stopped for user:', user.id, user.role);
            }
        });
      }
    };
  }, [connection, selectedChat, user]);

  // Загрузка списка чатов
  useEffect(() => {
    const fetchChats = async () => {
      if (!user) return;

      try {
        const endpoint =
          user.role === 'Client'
            ? `http://localhost:5000/api/Clients/${user.id}/Chat/chats`
            : `http://localhost:5000/api/Realtors/${user.id}/Chat/chats`;

        const response = await axios.get(endpoint, {
          headers: {
            Authorization: `Bearer ${user.token}`,
          },
        });

        console.log('Fetched chats:', response.data);

        const chatData = Array.isArray(response.data) ? response.data : [];
        setChats(chatData);
        setChatError(null);
      } catch (err) {
        console.error('Error fetching chats:', err.response?.data || err.message);
        setChatError('Не удалось загрузить список чатов. Попробуйте снова позже. Ошибка: ' + (err.response?.data?.message || err.message));
      }
    };

    if (isChatOpen) {
      fetchChats();
    }
  }, [user, isChatOpen]);

  // Функция для загрузки сообщений
  const loadChatMessages = async () => {
    if (!user || !selectedChat || !selectedChat.receiverId) {
      console.warn('Cannot load messages: user or selectedChat is missing or receiverId is null', { user, selectedChat });
      setChatError('Не выбран получатель для загрузки сообщений.');
      return;
    }
  
    try {
      const endpoint = 
      user.role === 'Client'
      ?`http://localhost:5000/api/Clients/${user.id}/Chat/messages/${selectedChat.receiverId}/${selectedChat.receiverType}`
      :`http://localhost:5000/api/Realtors/${user.id}/Chat/${selectedChat.receiverId}/${selectedChat.receiverType}`;
      console.log('Fetching messages from endpoint:', endpoint);
  
      const response = await axios.get(endpoint, {
        headers: {
          Authorization: `Bearer ${user.token}`,
        },
      });
  
      console.log('Fetched messages:', response.data);
  
      const messages = Array.isArray(response.data) ? response.data : [];
      setChatMessages(messages);
      setChatError(null);
    } catch (err) {
      console.error('Error loading chat messages:', err.response?.data || err.message);
      setChatError('Не удалось загрузить сообщения чата. Попробуйте снова.');
    }
  };

  // Загрузка сообщений при выборе чата
  useEffect(() => {
    if (selectedChat) {
      setChatMessages([]); // Очищаем сообщения при смене чата
      setLastMessageId(null); // Сбрасываем lastMessageId
      loadChatMessages();
    }
  }, [selectedChat, user]);

  // Периодическая загрузка новых сообщений (polling)
  useEffect(() => {
    if (!selectedChat || !selectedChat.receiverId) return;

    const interval = setInterval(() => {
      loadChatMessages();
    }, 5000); // Проверяем каждые 5 секунд

    return () => clearInterval(interval);
  }, [selectedChat, lastMessageId, user]);

  // Прокрутка к последнему сообщению при обновлении списка сообщений
  useEffect(() => {
    scrollToBottom();
  }, [chatMessages]);

  // Отправка нового сообщения
  const handleSendMessage = async (e) => {
    e.preventDefault();
  
    if (!newMessage.trim()) {
      setChatError('Сообщение не может быть пустым.');
      return;
    }
  
    if (!selectedChat || !selectedChat.receiverId || !selectedChat.receiverType) {
      setChatError('Выберите корректного получателя для отправки сообщения.');
      return;
    }
  
    try {
      const sendEndpoint = 
        user.role === 'Client'
        ? `http://localhost:5000/api/Clients/${user.id}/Chat/send/${selectedChat.receiverId}/${selectedChat.receiverType}`
        :`http://localhost:5000/api/Realtors/${user.id}/Chat/send/${selectedChat.receiverId}/${selectedChat.receiverType}`;
      const response = await axios.post(
        sendEndpoint,
        { content: newMessage },
        {
          headers: {
            Authorization: `Bearer ${user.token}`,
          },
        }
      );
  
      if (response.status === 200 || response.status === 201) {
        setNewMessage('');
        setChatError(null);
      }
    } catch (err) {
      console.error('Error sending message:', err.response?.data || err.message);
      setChatError('Не удалось отправить сообщение. Попробуйте снова.');
    }
  };

  // Выбор чата
  const handleSelectChat = (chat) => {
    console.log('Selecting chat:', chat);
    if (!chat || !chat.receiverId) {
      console.warn('Cannot select chat: chat or receiverId is missing', chat);
      setChatError('Ошибка: получатель чата не указан.');
      return;
    }
    setSelectedChat({
      receiverId: chat.receiverId,
      receiverName: chat.receiverName || 'Неизвестный пользователь',
      receiverType: chat.receiverType,
    });
  };

  if (!user) return null;

  return (
    <>
      {!isChatOpen && (
        <div className="chat-toggle-button">
          <Button
            variant="primary"
            onClick={toggleChat}
            className="rounded-circle chat-icon-button"
            title="Открыть чат"
          >
            <FaComments size={24} />
          </Button>
        </div>
      )}

      {isChatOpen && (
        <div className="chat-sidebar">
          <div className="chat-header">
            <h5>Сообщения</h5>
            <Button variant="link" onClick={toggleChat} className="close-btn">
              <FaTimes />
            </Button>
          </div>
          <div className="chat-content">
            {!selectedChat ? (
              <div className="chat-list">
                {chatError && <Alert variant="danger">{chatError}</Alert>}
                {chats.length > 0 ? (
                  chats.map((chat) => (
                    <div
                      key={`${chat.receiverId}-${chat.receiverType}`}
                      className="chat-item"
                      onClick={() => handleSelectChat(chat)}
                    >
                      <div className="chat-item-content">
                        <strong>{chat.receiverName || 'Неизвестный пользователь'}</strong>
                        <p>{chat.lastMessage || 'Нет сообщений'}</p>
                      </div>
                    </div>
                  ))
                ) : (
                  <p>Чатов пока нет. Начните общение!</p>
                )}
              </div>
            ) : (
              <div className="chat-messages-section">
                <div className="chat-messages-header">
                  <Button variant="link" onClick={() => setSelectedChat(null)} className="back-btn">
                    ←
                  </Button>
                  <h6>{selectedChat.receiverName || 'Неизвестный пользователь'}</h6>
                </div>
                {chatError && <Alert variant="danger">{chatError}</Alert>}
                <div className="chat-messages">
                  {chatMessages.length > 0 ? (
                    chatMessages.map((msg) => {
                      const isSentByCurrentUser = msg.senderId === user.id && msg.senderType === user.role;
                      return (
                        <div
                          key={msg.id}
                          className={`message ${isSentByCurrentUser ? 'sent' : 'received'}`}
                        >
                          <strong>
                            {isSentByCurrentUser ? 'Вы' : (msg.senderName || 'Неизвестный пользователь')}
                          </strong>
                          <p>{msg.content}</p>
                          <small>{new Date(msg.sentAt).toLocaleString()}</small>
                        </div>
                      );
                    })
                  ) : (
                    <p>Сообщений пока нет. Начните общение!</p>
                  )}
                  <div ref={messagesEndRef} />
                </div>
                <Form onSubmit={handleSendMessage} className="chat-input-form">
                  <Form.Group className="d-flex align-items-center">
                    <Form.Control
                      type="text"
                      value={newMessage}
                      onChange={(e) => setNewMessage(e.target.value)}
                      placeholder="Введите сообщение..."
                      className="chat-input"
                    />
                    <Button type="submit" variant="primary" className="send-btn">
                      <svg
                        width="20"
                        height="20"
                        viewBox="0 0 24 24"
                        fill="none"
                        xmlns="http://www.w3.org/2000/svg"
                      >
                        <path d="M2.01 21L23 12 2.01 3 2 10l15 2-15 2z" fill="white" />
                      </svg>
                    </Button>
                  </Form.Group>
                </Form>
              </div>
            )}
          </div>
        </div>
      )}

<style jsx="true">{`
        .chat-toggle-button {
          position: fixed;
          bottom: 20px;
          right: 20px;
          z-index: 1000;
        }
        .chat-icon-button {
          width: 60px;
          height: 60px;
          display: flex;
          align-items: center;
          justify-content: center;
          box-shadow: 0 2px 10px rgba(0, 0, 0, 0.2);
          transition: transform 0.2s ease;
        }
        .chat-icon-button:hover {
          transform: scale(1.1);
        }
        .chat-sidebar {
          position: fixed;
          top: 0;
          right: 0;
          width: 350px;
          height: 100%;
          background-color: #fff;
          box-shadow: -2px 0 5px rgba(0, 0, 0, 0.1);
          z-index: 1000;
          display: flex;
          flex-direction: column;
          transition: transform 0.3s ease;
        }
        .chat-header {
          display: flex;
          justify-content: space-between;
          align-items: center;
          padding: 15px 20px;
          border-bottom: 1px solid #eee;
          background-color: #f8f9fa;
        }
        .chat-header h5 {
          margin: 0;
          font-size: 1.2rem;
          color: #333;
        }
        .close-btn {
          padding: 0;
          color: #666;
        }
        .close-btn:hover {
          color: #333;
        }
        .chat-content {
          flex: 1;
          overflow-y: auto;
          padding: 20px;
        }
        .chat-list {
          display: flex;
          flex-direction: column;
          gap: 10px;
        }
        .chat-item {
          padding: 10px;
          border-radius: 8px;
          background-color: #f8f9fa;
          cursor: pointer;
          transition: background-color 0.2s ease;
        }
        .chat-item:hover {
          background-color: #e9ecef;
        }
        .chat-item-content {
          display: flex;
          flex-direction: column;
        }
        .chat-item-content strong {
          font-size: 1rem;
          color: #333;
        }
        .chat-item-content p {
          margin: 0;
          font-size: 0.9rem;
          color: #666;
          white-space: nowrap;
          overflow: hidden;
          text-overflow: ellipsis;
        }
        .chat-messages-section {
          display: flex;
          flex-direction: column;
          height: 100%;
        }
        .chat-messages-header {
          display: flex;
          align-items: center;
          padding-bottom: 10px;
          border-bottom: 1px solid #eee;
        }
        .chat-messages-header h6 {
          margin: 0;
          font-size: 1.1rem;
          color: #333;
        }
        .back-btn {
          padding: 0;
          margin-right: 10px;
          color: #666;
        }
        .back-btn:hover {
          color: #333;
        }
        .chat-messages {
          flex: 1;
          overflow-y: auto;
          padding: 15px 0;
          display: flex;
          flex-direction: column;
          gap: 10px;
        }
        .message {
          max-width: 70%;
          padding: 8px 12px;
          border-radius: 15px;
          font-size: 0.95rem;
        }
        .message.sent {
          align-self: flex-end;
          background-color: #007bff;
          color: white;
        }
        .message.received {
          align-self: flex-start;
          background-color: #f1f1f1;
          color: #333;
        }
        .message strong {
          display: block;
          font-size: 0.9rem;
          margin-bottom: 4px;
        }
        .message p {
          margin: 0;
        }
        .message small {
          font-size: 0.75rem;
          color: #999;
        }
        .chat-input-form {
          padding-top: 10px;
          border-top: 1px solid #eee;
        }
        .chat-input {
          border-radius: 20px;
          border: 1px solid #ddd;
          padding: 8px 15px;
          font-size: 0.95rem;
        }
        .chat-input:focus {
          box-shadow: none;
          border-color: #007bff;
        }
        .send-btn {
          margin-left: 10px;
          border-radius: 50%;
          padding: 8px;
          background-color: #007bff;
          border: none;
        }
        .send-btn:hover {
          background-color: #0056b3;
        }

        /* Адаптивность для мобильных устройств (до 576px) */
        @media (max-width: 576px) {
          .chat-toggle-button {
            bottom: 15px;
            right: 15px;
          }
          .chat-icon-button {
            width: 50px;
            height: 50px;
          }
          .chat-sidebar {
            width: 100% !important;
            transform: translateX(${isChatOpen ? '0' : '100%'});
          }
          .chat-header h5 {
            font-size: 1rem;
          }
          .chat-item-content strong {
            font-size: 0.9rem;
          }
          .chat-item-content p {
            font-size: 0.8rem;
          }
          .chat-messages-header h6 {
            font-size: 0.95rem;
          }
          .message {
            font-size: 0.85rem;
            padding: 6px 10px;
          }
          .message strong {
            font-size: 0.8rem;
          }
          .message small {
            font-size: 0.65rem;
          }
          .chat-input {
            font-size: 0.85rem;
            padding: 6px 12px;
          }
          .send-btn {
            padding: 6px;
          }
        }

        /* Планшеты (577px–768px) */
        @media (min-width: 577px) and (max-width: 768px) {
          .chat-sidebar {
            width: 300px;
          }
          .chat-header h5 {
            font-size: 1.1rem;
          }
          .chat-item-content strong {
            font-size: 0.95rem;
          }
          .chat-item-content p {
            font-size: 0.85rem;
          }
          .chat-messages-header h6 {
            font-size: 1rem;
          }
          .message {
            font-size: 0.9rem;
          }
          .message strong {
            font-size: 0.85rem;
          }
          .message small {
            font-size: 0.7rem;
          }
          .chat-input {
            font-size: 0.9rem;
          }
        }

        /* Десктоп (769px и выше) */
        @media (min-width: 769px) {
          .chat-sidebar {
            width: 350px;
          }
        }
      `}</style>
    </>
  );
};

export default ChatSideBar;