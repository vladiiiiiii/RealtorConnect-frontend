import React, { useState, useEffect, useContext, useRef, useCallback } from "react";
import { AuthContext } from "../context/AuthContext";
import { useChat } from "../context/ChatContext";
import { Form, Button, Alert, Spinner } from "react-bootstrap";
import { FaTimes, FaComments, FaArrowLeft } from "react-icons/fa";
import { Link } from "react-router-dom";
import axios from "axios";
import { HubConnectionBuilder, LogLevel } from "@microsoft/signalr";

const API_BASE_URL = process.env.REACT_APP_API_URL || "http://localhost:5000";

const ChatSideBar = () => {
  const { user, logout } = useContext(AuthContext);
  const { isChatOpen, toggleChat, selectedChat, setSelectedChat } = useChat();

  const [chats, setChats] = useState([]);
  const [chatMessages, setChatMessages] = useState([]);
  const [newMessage, setNewMessage] = useState("");
  const [chatError, setChatError] = useState(null);
  const [connectionState, setConnectionState] = useState("disconnected");
  const [loadingChats, setLoadingChats] = useState(false);
  const [loadingMessages, setLoadingMessages] = useState(false);
  const [sending, setSending] = useState(false);

  const connectionRef = useRef(null);
  const messagesEndRef = useRef(null);
  const selectedChatRef = useRef(selectedChat);

  useEffect(() => {
    selectedChatRef.current = selectedChat;
  }, [selectedChat]);

  const getErrorMessage = (err, fallback) => {
    if (typeof err?.response?.data === "string") return err.response.data;
    return err?.response?.data?.message || err?.message || fallback;
  };

  const normalizeArray = (data) => {
    if (!data) return [];
    if (Array.isArray(data)) return data;
    if (Array.isArray(data.$values)) return data.$values;
    return [];
  };

  const getAvatarUrl = (photoUrl) => {
    if (!photoUrl) return "";
    if (photoUrl.startsWith("http://") || photoUrl.startsWith("https://")) return photoUrl;
    return `${API_BASE_URL}${photoUrl}`;
  };

  const getProfileLink = (id, type) => {
    if (!id || !type) return "#";
    if (type === "Realtor") return `/public/realtor/${id}`;
    if (type === "Client") return `/public/client/${id}`;
    return "#";
  };

  const getInitials = (name) => {
    if (!name) return "?";
    const parts = String(name).trim().split(" ").filter(Boolean);
    if (parts.length === 1) return parts[0][0]?.toUpperCase() || "?";
    return `${parts[0][0] || ""}${parts[1][0] || ""}`.toUpperCase();
  };

  const scrollToBottom = useCallback(() => {
    requestAnimationFrame(() => {
      messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
    });
  }, []);

  const getChatsEndpoint = () => {
    if (!user) return "";
    return user.role === "Client"
      ? `${API_BASE_URL}/api/Clients/${user.id}/Chat/chats`
      : `${API_BASE_URL}/api/Realtors/${user.id}/Chat/chats`;
  };

  const getMessagesEndpoint = (chat) => {
    if (!user || !chat?.receiverId || !chat?.receiverType) return "";

    return user.role === "Client"
      ? `${API_BASE_URL}/api/Clients/${user.id}/Chat/messages/${chat.receiverId}/${chat.receiverType}`
      : `${API_BASE_URL}/api/Realtors/${user.id}/Chat/${chat.receiverId}/${chat.receiverType}`;
  };

  const getSendEndpoint = (chat) => {
    if (!user || !chat?.receiverId || !chat?.receiverType) return "";

    return user.role === "Client"
      ? `${API_BASE_URL}/api/Clients/${user.id}/Chat/send/${chat.receiverId}/${chat.receiverType}`
      : `${API_BASE_URL}/api/Realtors/${user.id}/Chat/send/${chat.receiverId}/${chat.receiverType}`;
  };

  const fetchChats = useCallback(async () => {
    if (!user) return;

    setLoadingChats(true);
    try {
      const response = await axios.get(getChatsEndpoint(), {
        headers: { Authorization: `Bearer ${user.token}` },
      });

      const chatData = normalizeArray(response.data);
      setChats(chatData);
      setChatError(null);
    } catch (err) {
      console.error("Error fetching chats:", err);
      setChatError(getErrorMessage(err, "Не удалось загрузить список чатов."));
    } finally {
      setLoadingChats(false);
    }
  }, [user]);

  const loadChatMessages = useCallback(
    async (chatToLoad = selectedChatRef.current) => {
      if (!user || !chatToLoad?.receiverId || !chatToLoad?.receiverType) return;

      setLoadingMessages(true);

      try {
        const response = await axios.get(getMessagesEndpoint(chatToLoad), {
          headers: { Authorization: `Bearer ${user.token}` },
        });

        const messages = normalizeArray(response.data);
        setChatMessages(messages);
        setChatError(null);
        setTimeout(scrollToBottom, 50);
      } catch (err) {
        console.error("Error loading chat messages:", err);
        setChatError(getErrorMessage(err, "Не удалось загрузить сообщения чата."));
      } finally {
        setLoadingMessages(false);
      }
    },
    [user, scrollToBottom]
  );

  useEffect(() => {
    if (!user) return;

    let mounted = true;

    const connection = new HubConnectionBuilder()
      .withUrl(`${API_BASE_URL}/chatHub`, {
        accessTokenFactory: () => user.token,
      })
      .withAutomaticReconnect([0, 2000, 5000, 10000])
      .configureLogging(LogLevel.Information)
      .build();

    connectionRef.current = connection;

    connection.on("ReceiveMessage", (message) => {
      const currentChat = selectedChatRef.current;

      const isForCurrentChat =
        currentChat &&
        (
          (
            Number(message.senderId) === Number(user.id) &&
            message.senderType === user.role &&
            Number(message.receiverId) === Number(currentChat.receiverId) &&
            message.receiverType === currentChat.receiverType
          ) ||
          (
            Number(message.receiverId) === Number(user.id) &&
            message.receiverType === user.role &&
            Number(message.senderId) === Number(currentChat.receiverId) &&
            message.senderType === currentChat.receiverType
          )
        );

      if (isForCurrentChat) {
        setChatMessages((prev) => {
          const exists = prev.some((msg) => Number(msg.id) === Number(message.id));
          if (exists) return prev;
          return [...prev, message];
        });
        setTimeout(scrollToBottom, 50);
      }

      const chatReceiverId =
        message.senderType === user.role ? message.receiverId : message.senderId;

      const chatReceiverType =
        message.senderType === user.role ? message.receiverType : message.senderType;

      const chatReceiverName =
        message.senderType === user.role ? message.receiverName : message.senderName;

      const chatReceiverPhotoUrl =
        message.senderType === user.role ? message.receiverPhotoUrl : message.senderPhotoUrl;

      setChats((prevChats) => {
        const existingIndex = prevChats.findIndex(
          (chat) =>
            Number(chat.receiverId) === Number(chatReceiverId) &&
            chat.receiverType === chatReceiverType
        );

        const updatedChat = {
          receiverId: chatReceiverId,
          receiverType: chatReceiverType,
          receiverName: chatReceiverName || "Неизвестный пользователь",
          receiverPhotoUrl: chatReceiverPhotoUrl || "",
          lastMessage: message.content,
        };

        if (existingIndex === -1) {
          return [updatedChat, ...prevChats];
        }

        const copy = [...prevChats];
        copy.splice(existingIndex, 1);
        return [updatedChat, ...copy];
      });
    });

    connection.onreconnecting(() => {
      if (mounted) {
        setConnectionState("reconnecting");
        setChatError("Переподключение к чату...");
      }
    });

    connection.onreconnected(() => {
      if (mounted) {
        setConnectionState("connected");
        setChatError(null);
      }
    });

    connection.onclose(() => {
      if (mounted) {
        setConnectionState("disconnected");
      }
    });

    const startConnection = async () => {
      try {
        await connection.start();

        if (!mounted) return;

        setConnectionState("connected");
        setChatError(null);

        await connection.invoke("JoinGroup", user.id.toString());
      } catch (err) {
        console.error("SignalR connection error:", err);
        if (mounted) {
          setConnectionState("error");
          setChatError("Не удалось подключиться к чату в реальном времени.");
        }
      }
    };

    startConnection();

    return () => {
      mounted = false;
      connection.off("ReceiveMessage");
      connection.stop().catch((err) => {
        console.error("Error stopping SignalR connection:", err);
      });
    };
  }, [user, scrollToBottom]);

  useEffect(() => {
    if (!user || !isChatOpen) return;
    fetchChats();
  }, [user, isChatOpen, fetchChats]);

  useEffect(() => {
    if (!selectedChat) return;
    setChatMessages([]);
    loadChatMessages(selectedChat);
  }, [selectedChat, loadChatMessages]);

  const handleSendMessage = async (e) => {
    e.preventDefault();

    if (!newMessage.trim()) {
      setChatError("Сообщение не может быть пустым.");
      return;
    }

    if (!selectedChat?.receiverId || !selectedChat?.receiverType) {
      setChatError("Выберите корректного получателя.");
      return;
    }

    setSending(true);

    try {
      const response = await axios.post(
        getSendEndpoint(selectedChat),
        { content: newMessage.trim() },
        {
          headers: { Authorization: `Bearer ${user.token}` },
        }
      );

      if (response.status === 200 || response.status === 201) {
        setNewMessage("");
        setChatError(null);
      }
    } catch (err) {
      console.error("Error sending message:", err);

      if (err?.response?.status === 401) {
        logout?.();
        setChatError("Сессия истекла. Войдите снова.");
      } else {
        setChatError(getErrorMessage(err, "Не удалось отправить сообщение."));
      }
    } finally {
      setSending(false);
    }
  };

  const handleSelectChat = (chat) => {
    if (!chat?.receiverId || !chat?.receiverType) {
      setChatError("Ошибка: получатель чата не указан.");
      return;
    }

    setSelectedChat({
      receiverId: chat.receiverId,
      receiverName: chat.receiverName || "Неизвестный пользователь",
      receiverType: chat.receiverType,
      receiverPhotoUrl: chat.receiverPhotoUrl || "",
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
            <div>
              <h5>Сообщения</h5>
              <small style={{ color: "#6b7280" }}>
                {connectionState === "connected"
                  ? "Онлайн"
                  : connectionState === "reconnecting"
                  ? "Переподключение..."
                  : "Нет соединения"}
              </small>
            </div>

            <Button variant="link" onClick={toggleChat} className="close-btn">
              <FaTimes />
            </Button>
          </div>

          <div className="chat-content">
            {!selectedChat ? (
              <div className="chat-list">
                {chatError && <Alert variant="danger">{chatError}</Alert>}

                {loadingChats ? (
                  <div className="d-flex align-items-center gap-2">
                    <Spinner size="sm" />
                    <span>Загрузка чатов...</span>
                  </div>
                ) : chats.length > 0 ? (
                  chats.map((chat) => (
                    <div
                      key={`${chat.receiverId}-${chat.receiverType}`}
                      className="chat-item"
                      onClick={() => handleSelectChat(chat)}
                    >
                      <div className="chat-avatar-wrap">
                        {chat.receiverPhotoUrl ? (
                          <img
                            src={getAvatarUrl(chat.receiverPhotoUrl)}
                            alt={chat.receiverName}
                            className="chat-avatar"
                          />
                        ) : (
                          <div className="chat-avatar-fallback">
                            {getInitials(chat.receiverName)}
                          </div>
                        )}
                      </div>

                      <div className="chat-item-content">
                        <strong>{chat.receiverName || "Неизвестный пользователь"}</strong>
                        <p>{chat.lastMessage || "Нет сообщений"}</p>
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
                  <Button
                    variant="link"
                    onClick={() => setSelectedChat(null)}
                    className="back-btn"
                  >
                    <FaArrowLeft />
                  </Button>

                  <div className="selected-chat-user">
                    {selectedChat.receiverPhotoUrl ? (
                      <img
                        src={getAvatarUrl(selectedChat.receiverPhotoUrl)}
                        alt={selectedChat.receiverName}
                        className="chat-avatar header-avatar"
                      />
                    ) : (
                      <div className="chat-avatar-fallback header-avatar-fallback">
                        {getInitials(selectedChat.receiverName)}
                      </div>
                    )}

                    <Link
                      to={getProfileLink(selectedChat.receiverId, selectedChat.receiverType)}
                      className="chat-user-link"
                    >
                      {selectedChat.receiverName || "Неизвестный пользователь"}
                    </Link>
                  </div>
                </div>

                {chatError && <Alert variant="danger">{chatError}</Alert>}

                <div className="chat-messages">
                  {loadingMessages ? (
                    <div className="d-flex align-items-center gap-2">
                      <Spinner size="sm" />
                      <span>Загрузка сообщений...</span>
                    </div>
                  ) : chatMessages.length > 0 ? (
                    chatMessages.map((msg) => {
                      const isSentByCurrentUser =
                        Number(msg.senderId) === Number(user.id) &&
                        msg.senderType === user.role;

                      const authorName = isSentByCurrentUser
                        ? "Вы"
                        : msg.senderName || "Неизвестный пользователь";

                      const authorPhoto = msg.senderPhotoUrl;
                      const profileLink = getProfileLink(msg.senderId, msg.senderType);

                      return (
                        <div
                          key={msg.id}
                          className={`message-row ${isSentByCurrentUser ? "mine" : "other"}`}
                        >
                          {!isSentByCurrentUser && (
                            <Link to={profileLink} className="message-avatar-link">
                              {authorPhoto ? (
                                <img
                                  src={getAvatarUrl(authorPhoto)}
                                  alt={authorName}
                                  className="message-avatar"
                                />
                              ) : (
                                <div className="message-avatar-fallback">
                                  {getInitials(authorName)}
                                </div>
                              )}
                            </Link>
                          )}

                          <div
                            className={`message ${isSentByCurrentUser ? "sent" : "received"}`}
                          >
                            {isSentByCurrentUser ? (
                              <strong>Вы</strong>
                            ) : (
                              <Link to={profileLink} className="message-user-link">
                                {authorName}
                              </Link>
                            )}

                            <p>{msg.content}</p>
                            <small>{new Date(msg.sentAt).toLocaleString()}</small>
                          </div>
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
                      maxLength={400}
                      disabled={sending}
                    />
                    <Button
                      type="submit"
                      variant="primary"
                      className="send-btn"
                      disabled={sending || !newMessage.trim()}
                    >
                      {sending ? (
                        <Spinner size="sm" animation="border" />
                      ) : (
                        <svg
                          width="20"
                          height="20"
                          viewBox="0 0 24 24"
                          fill="none"
                          xmlns="http://www.w3.org/2000/svg"
                        >
                          <path d="M2.01 21L23 12 2.01 3 2 10l15 2-15 2z" fill="white" />
                        </svg>
                      )}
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
          width: 380px;
          height: 100%;
          background-color: #fff;
          box-shadow: -2px 0 18px rgba(0, 0, 0, 0.12);
          z-index: 1000;
          display: flex;
          flex-direction: column;
        }

        .chat-header {
          display: flex;
          justify-content: space-between;
          align-items: center;
          padding: 16px 20px;
          border-bottom: 1px solid #eee;
          background-color: #f8f9fa;
        }

        .chat-header h5 {
          margin: 0;
          font-size: 1.15rem;
          color: #333;
          font-weight: 700;
        }

        .close-btn {
          padding: 0;
          color: #666;
          text-decoration: none;
        }

        .close-btn:hover {
          color: #333;
        }

        .chat-content {
          flex: 1;
          overflow-y: auto;
          padding: 18px;
        }

        .chat-list {
          display: flex;
          flex-direction: column;
          gap: 10px;
        }

        .chat-item {
          padding: 12px;
          border-radius: 14px;
          background-color: #f8f9fa;
          cursor: pointer;
          transition: background-color 0.2s ease, transform 0.15s ease;
          display: flex;
          align-items: center;
          gap: 12px;
        }

        .chat-item:hover {
          background-color: #eef2f7;
          transform: translateY(-1px);
        }

        .chat-item-content {
          display: flex;
          flex-direction: column;
          min-width: 0;
          flex: 1;
        }

        .chat-item-content strong {
          font-size: 0.98rem;
          color: #333;
        }

        .chat-item-content p {
          margin: 0;
          font-size: 0.88rem;
          color: #666;
          white-space: nowrap;
          overflow: hidden;
          text-overflow: ellipsis;
        }

        .chat-avatar-wrap {
          flex-shrink: 0;
        }

        .chat-avatar,
        .message-avatar {
          width: 42px;
          height: 42px;
          border-radius: 50%;
          object-fit: cover;
          border: 1px solid #e5e7eb;
        }

        .header-avatar {
          width: 38px;
          height: 38px;
        }

        .chat-avatar-fallback,
        .message-avatar-fallback,
        .header-avatar-fallback {
          width: 42px;
          height: 42px;
          border-radius: 50%;
          background: #dbeafe;
          color: #1d4ed8;
          display: flex;
          align-items: center;
          justify-content: center;
          font-weight: 800;
          border: 1px solid #bfdbfe;
          flex-shrink: 0;
        }

        .header-avatar-fallback {
          width: 38px;
          height: 38px;
        }

        .chat-messages-section {
          display: flex;
          flex-direction: column;
          height: 100%;
        }

        .chat-messages-header {
          display: flex;
          align-items: center;
          padding-bottom: 12px;
          border-bottom: 1px solid #eee;
          gap: 10px;
        }

        .back-btn {
          padding: 0;
          color: #666;
          text-decoration: none;
          flex-shrink: 0;
        }

        .back-btn:hover {
          color: #333;
        }

        .selected-chat-user {
          display: flex;
          align-items: center;
          gap: 10px;
          min-width: 0;
        }

        .chat-user-link {
          text-decoration: none;
          color: #111827;
          font-weight: 700;
          font-size: 1rem;
          white-space: nowrap;
          overflow: hidden;
          text-overflow: ellipsis;
        }

        .chat-user-link:hover {
          color: #2563eb;
        }

        .chat-messages {
          flex: 1;
          overflow-y: auto;
          padding: 15px 0;
          display: flex;
          flex-direction: column;
          gap: 12px;
        }

        .message-row {
          display: flex;
          align-items: flex-end;
          gap: 8px;
        }

        .message-row.mine {
          justify-content: flex-end;
        }

        .message-row.other {
          justify-content: flex-start;
        }

        .message-avatar-link {
          text-decoration: none;
          flex-shrink: 0;
        }

        .message {
          max-width: 75%;
          padding: 10px 13px;
          border-radius: 18px;
          font-size: 0.95rem;
          box-shadow: 0 2px 8px rgba(15, 23, 42, 0.06);
        }

        .message.sent {
          background-color: #2563eb;
          color: white;
          border-bottom-right-radius: 6px;
        }

        .message.received {
          background-color: #f3f4f6;
          color: #111827;
          border-bottom-left-radius: 6px;
        }

        .message strong,
        .message-user-link {
          display: inline-block;
          font-size: 0.87rem;
          margin-bottom: 4px;
          font-weight: 700;
          text-decoration: none;
        }

        .message-user-link {
          color: #2563eb;
        }

        .message-user-link:hover {
          color: #1d4ed8;
        }

        .message.sent strong {
          color: #ffffff;
        }

        .message p {
          margin: 0;
          white-space: pre-wrap;
          word-break: break-word;
        }

        .message small {
          display: block;
          margin-top: 5px;
          font-size: 0.72rem;
          color: rgba(255,255,255,0.82);
          text-align: right;
        }

        .message.received small {
          color: #6b7280;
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
          width: 42px;
          height: 42px;
          display: flex;
          align-items: center;
          justify-content: center;
          background-color: #007bff;
          border: none;
        }

        .send-btn:hover {
          background-color: #0056b3;
        }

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
          }

          .chat-content {
            padding: 14px;
          }

          .message {
            max-width: 82%;
            font-size: 0.88rem;
          }

          .chat-avatar,
          .message-avatar,
          .chat-avatar-fallback,
          .message-avatar-fallback {
            width: 36px;
            height: 36px;
          }
        }

        @media (min-width: 577px) and (max-width: 768px) {
          .chat-sidebar {
            width: 320px;
          }
        }
      `}</style>
    </>
  );
};

export default ChatSideBar;