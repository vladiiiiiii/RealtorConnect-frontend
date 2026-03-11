import React, { useState, useEffect, useContext, useMemo } from "react";
import {
  Container,
  Button,
  Modal,
  Form,
  Alert,
  Table,
  Pagination,
  Badge,
  Image,
  Spinner,
  Nav,
  Card,
} from "react-bootstrap";
import { AuthContext } from "../context/AuthContext";
import { useChat } from "../context/ChatContext";
import { Link, useNavigate } from "react-router-dom";
import { toast } from "react-toastify";
import {
  API_BASE_URL,
  getMyClients,
  checkClientEmail,
  createClientByRealtor,
  removeClientFromRealtorList,
  deleteClientFromDatabase,
} from "../services/api";
import {
  FaHome,
  FaEnvelope,
  FaTrash,
  FaUserPlus,
  FaUser,
  FaUserCheck,
  FaDatabase,
} from "react-icons/fa";

const MyClients = () => {
  const { user, logout } = useContext(AuthContext);
  const { toggleChat, setSelectedChat } = useChat();
  const navigate = useNavigate();

  const [clients, setClients] = useState([]);
  const [loading, setLoading] = useState(true);
  const [pageLoading, setPageLoading] = useState(false);
  const [error, setError] = useState(null);

  const [activeTab, setActiveTab] = useState("registered");

  const [currentPage, setCurrentPage] = useState(1);
  const [pageSize] = useState(10);

  const [showAddModal, setShowAddModal] = useState(false);
  const [addLoading, setAddLoading] = useState(false);
  const [addError, setAddError] = useState(null);
  const [emailExists, setEmailExists] = useState(false);
  const [checkingEmail, setCheckingEmail] = useState(false);

  const [addFormData, setAddFormData] = useState({
    firstName: "",
    lastName: "",
    email: "",
    phone: "",
    password: "",
    registerInSystem: true,
  });

  const [showDeleteModal, setShowDeleteModal] = useState(false);
  const [deleteLoading, setDeleteLoading] = useState(false);
  const [clientToDelete, setClientToDelete] = useState(null);

  const normalizeApiError = (err, fallbackMessage) => {
    if (err?.response?.status === 401) {
      toast.error("Сессия истекла. Пожалуйста, войдите снова.", {
        position: "top-right",
      });
      logout();
      return "Сессия истекла. Пожалуйста, войдите снова.";
    }

    if (typeof err?.response?.data === "string") {
      return err.response.data;
    }

    if (err?.response?.data?.message) {
      return err.response.data.message;
    }

    return fallbackMessage;
  };

  const getPhotoUrl = (photoUrl) => {
    if (!photoUrl) return null;
    if (photoUrl.startsWith("http://") || photoUrl.startsWith("https://")) {
      return photoUrl;
    }
    return `${API_BASE_URL}${photoUrl}`;
  };

  const normalizePhone = (value) => {
    return value.replace(/[^0-9+]/g, "");
  };

  const isValidRussianPhone = (value) => {
    if (!value) return true;
    const cleaned = normalizePhone(value);
    return /^(?:\+7|8)\d{10}$/.test(cleaned);
  };

  const fetchClients = async (showMainLoader = false) => {
    if (!user || user.role !== "Realtor") {
      setError("Доступно только для риэлторов.");
      setLoading(false);
      return;
    }

    try {
      if (showMainLoader) {
        setLoading(true);
      } else {
        setPageLoading(true);
      }

      const response = await getMyClients(1, 1000);

      const fetchedClients =
        response?.data?.Clients || response?.data?.clients || [];

      if (!Array.isArray(fetchedClients)) {
        throw new Error("Некорректный формат данных: clients должен быть массивом.");
      }

      setClients(fetchedClients);
      setError(null);
    } catch (err) {
      const message = normalizeApiError(
        err,
        "Не удалось загрузить список клиентов."
      );
      setError(message);
    } finally {
      setLoading(false);
      setPageLoading(false);
    }
  };

  useEffect(() => {
    fetchClients(true);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user]);

  const registeredClients = useMemo(() => {
    return clients.filter((client) => client.isRegisteredInSystem);
  }, [clients]);

  const databaseClients = useMemo(() => {
    return clients.filter((client) => !client.isRegisteredInSystem);
  }, [clients]);

  const currentClients = useMemo(() => {
    return activeTab === "registered" ? registeredClients : databaseClients;
  }, [activeTab, registeredClients, databaseClients]);

  const totalClients = currentClients.length;

  const totalPages = useMemo(() => {
    const pages = Math.ceil(totalClients / pageSize);
    return pages > 0 ? pages : 1;
  }, [totalClients, pageSize]);

  const paginatedClients = useMemo(() => {
    const start = (currentPage - 1) * pageSize;
    const end = start + pageSize;
    return currentClients.slice(start, end);
  }, [currentClients, currentPage, pageSize]);

  useEffect(() => {
    setCurrentPage(1);
  }, [activeTab]);

  useEffect(() => {
    if (currentPage > totalPages) {
      setCurrentPage(totalPages);
    }
  }, [currentPage, totalPages]);

  const resetAddForm = () => {
    setAddFormData({
      firstName: "",
      lastName: "",
      email: "",
      phone: "",
      password: "",
      registerInSystem: true,
    });
    setAddError(null);
    setEmailExists(false);
    setCheckingEmail(false);
  };

  const handleShowAddModal = () => {
    resetAddForm();
    setShowAddModal(true);
  };

  const handleCloseAddModal = () => {
    setShowAddModal(false);
    resetAddForm();
  };

  const checkEmailDebounced = async (emailValue, shouldRegister) => {
    if (!shouldRegister && !emailValue.trim()) {
      setEmailExists(false);
      setCheckingEmail(false);
      return;
    }

    if (!emailValue.trim()) {
      setEmailExists(false);
      setCheckingEmail(false);
      return;
    }

    try {
      setCheckingEmail(true);
      const response = await checkClientEmail(emailValue.trim());
      setEmailExists(!!response?.data?.Exists);
    } catch (err) {
      const message = normalizeApiError(err, "Не удалось проверить email.");
      setAddError(message);
    } finally {
      setCheckingEmail(false);
    }
  };

  useEffect(() => {
    const timeout = setTimeout(() => {
      checkEmailDebounced(addFormData.email, addFormData.registerInSystem);
    }, 450);

    return () => clearTimeout(timeout);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [addFormData.email, addFormData.registerInSystem]);

  const handleAddInputChange = (e) => {
    const { name, value } = e.target;

    setAddFormData((prev) => ({
      ...prev,
      [name]: value,
    }));

    setAddError(null);
  };

  const validateAddForm = () => {
    const { firstName, lastName, email, phone, password, registerInSystem } =
      addFormData;

    if (!firstName.trim() || !lastName.trim()) {
      return "Пожалуйста, заполните имя и фамилию.";
    }

    if (registerInSystem) {
      if (!email.trim()) {
        return "Для регистрации клиента в системе email обязателен.";
      }

      const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
      if (!emailRegex.test(email.trim())) {
        return "Некорректный формат email.";
      }

      if (emailExists) {
        return "Этот email уже используется.";
      }

      if (!password.trim()) {
        return "Для регистрации клиента в системе пароль обязателен.";
      }

      if (password.trim().length < 6) {
        return "Пароль должен содержать минимум 6 символов.";
      }
    } else {
      if (email.trim()) {
        const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
        if (!emailRegex.test(email.trim())) {
          return "Некорректный формат email.";
        }

        if (emailExists) {
          return "Этот email уже используется.";
        }
      }
    }

    if (phone.trim() && !isValidRussianPhone(phone.trim())) {
      return "Номер телефона должен быть в формате +7xxxxxxxxxx или 8xxxxxxxxxx.";
    }

    return null;
  };

  const handleAddSubmit = async (e) => {
    e.preventDefault();
    setAddError(null);

    const validationError = validateAddForm();
    if (validationError) {
      setAddError(validationError);
      return;
    }

    try {
      setAddLoading(true);

      const payload = {
        firstName: addFormData.firstName.trim(),
        lastName: addFormData.lastName.trim(),
        email: addFormData.email.trim() || null,
        phone: addFormData.phone.trim()
          ? normalizePhone(addFormData.phone.trim())
          : null,
        password: addFormData.registerInSystem ? addFormData.password : null,
        registerInSystem: addFormData.registerInSystem,
        groupClientId: null,
      };

      await createClientByRealtor(payload);

      toast.success(
        addFormData.registerInSystem
          ? "Клиент зарегистрирован в системе."
          : "Клиент добавлен в базу клиентов.",
        { position: "top-right" }
      );

      const createdAsRegistered = addFormData.registerInSystem;

      handleCloseAddModal();
      await fetchClients(false);
      setActiveTab(createdAsRegistered ? "registered" : "database");
      setCurrentPage(1);
    } catch (err) {
      const message = normalizeApiError(err, "Ошибка при добавлении клиента.");
      setAddError(message);
    } finally {
      setAddLoading(false);
    }
  };

  const handleShowDeleteModal = (client) => {
    if (!client?.id) {
      toast.error("Не удалось определить клиента.", { position: "top-right" });
      return;
    }

    setClientToDelete(client);
    setShowDeleteModal(true);
  };

  const handleCloseDeleteModal = () => {
    setShowDeleteModal(false);
    setClientToDelete(null);
    setDeleteLoading(false);
  };

  const handleRemoveFromList = async () => {
    if (!clientToDelete?.id) {
      toast.error("Не удалось определить клиента.", { position: "top-right" });
      handleCloseDeleteModal();
      return;
    }

    try {
      setDeleteLoading(true);

      await removeClientFromRealtorList(clientToDelete.id);

      toast.success("Клиент убран из списка.", {
        position: "top-right",
      });

      handleCloseDeleteModal();
      await fetchClients(false);
    } catch (err) {
      const message = normalizeApiError(
        err,
        "Ошибка при удалении клиента из списка."
      );
      toast.error(message, { position: "top-right" });
      setDeleteLoading(false);
    }
  };

  const handleDeleteFromBase = async () => {
    if (!clientToDelete?.id) {
      toast.error("Не удалось определить клиента.", { position: "top-right" });
      handleCloseDeleteModal();
      return;
    }

    try {
      setDeleteLoading(true);

      await deleteClientFromDatabase(clientToDelete.id);

      toast.success("Клиент удалён из базы клиентов.", {
        position: "top-right",
      });

      handleCloseDeleteModal();
      await fetchClients(false);
    } catch (err) {
      const message = normalizeApiError(
        err,
        "Ошибка при удалении клиента из базы."
      );
      toast.error(message, { position: "top-right" });
      setDeleteLoading(false);
    }
  };

  const handleMessageClient = (client) => {
    toggleChat();
    setSelectedChat({
      receiverId: client.id,
      receiverName: `${client.firstName} ${client.lastName}`,
      receiverType: "Client",
    });
  };

  const handleOpenProfile = (client) => {
    if (!client?.canOpenProfile) return;
    navigate(`/public/client/${client.id}`);
  };

  const handlePageChange = (page) => {
    if (page < 1 || page > totalPages || page === currentPage) return;
    setCurrentPage(page);
  };

  const renderClientNameBlock = (client) => {
    const content = (
      <div className="d-flex align-items-center gap-2">
        {client.photoUrl ? (
          <Image
            src={getPhotoUrl(client.photoUrl)}
            roundedCircle
            width={44}
            height={44}
            style={{ objectFit: "cover", border: "1px solid #ddd" }}
            alt={`${client.firstName} ${client.lastName}`}
          />
        ) : (
          <div
            style={{
              width: 44,
              height: 44,
              borderRadius: "50%",
              background: "#f1f3f5",
              color: "#333",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              border: "1px solid #ddd",
              fontWeight: "600",
              flexShrink: 0,
            }}
          >
            {(client.firstName?.[0] || "") + (client.lastName?.[0] || "")}
          </div>
        )}

        <div>
          <div style={{ fontWeight: "600", color: "#222" }}>
            {client.firstName || "-"} {client.lastName || "-"}
          </div>

          <div className="mt-1">
            {client.isRegisteredInSystem ? (
              <Badge bg="success">Зарегистрирован в системе</Badge>
            ) : (
              <Badge bg="secondary">База клиентов</Badge>
            )}
          </div>
        </div>
      </div>
    );

    if (client.canOpenProfile) {
      return (
        <button
          type="button"
          onClick={() => handleOpenProfile(client)}
          style={{
            background: "none",
            border: "none",
            padding: 0,
            textAlign: "left",
            cursor: "pointer",
          }}
        >
          {content}
        </button>
      );
    }

    return content;
  };

  if (!user || user.role !== "Realtor") {
    return (
      <Container className="my-5">
        <Alert variant="danger">
          Эта страница доступна только для риэлторов.
        </Alert>
      </Container>
    );
  }

  if (loading) {
    return (
      <Container className="my-5 text-center">
        <Spinner animation="border" />
        <div className="mt-3">Загрузка клиентов...</div>
      </Container>
    );
  }

  if (error) {
    return (
      <Container className="my-5">
        <Alert variant="danger">{error}</Alert>
      </Container>
    );
  }

  return (
    <Container className="my-5">
      <div className="d-flex justify-content-between align-items-center flex-wrap gap-3 mb-4">
        <h1
          style={{
            fontSize: "2rem",
            fontWeight: "700",
            color: "#222",
            marginBottom: 0,
          }}
        >
          Мои клиенты
        </h1>

        <div className="d-flex gap-2 flex-wrap">
          <Button
            variant="outline-primary"
            onClick={handleShowAddModal}
            style={{
              borderRadius: "20px",
              padding: "8px 16px",
              fontSize: "1rem",
            }}
          >
            <FaUserPlus className="me-2" />
            Добавить клиента
          </Button>

          <Link to="/">
            <Button
              variant="outline-secondary"
              style={{
                borderRadius: "20px",
                padding: "8px 16px",
                fontSize: "1rem",
              }}
            >
              <FaHome className="me-2" />
              На главную
            </Button>
          </Link>
        </div>
      </div>

      <Card className="mb-4 shadow-sm border-0">
        <Card.Body>
          <Nav
            variant="tabs"
            activeKey={activeTab}
            onSelect={(selectedKey) => setActiveTab(selectedKey || "registered")}
            className="mb-3"
          >
            <Nav.Item>
              <Nav.Link eventKey="registered">
                <FaUserCheck className="me-2" />
                Зарегистрированы в системе
                <Badge bg="success" className="ms-2">
                  {registeredClients.length}
                </Badge>
              </Nav.Link>
            </Nav.Item>

            <Nav.Item>
              <Nav.Link eventKey="database">
                <FaDatabase className="me-2" />
                База клиентов
                <Badge bg="secondary" className="ms-2">
                  {databaseClients.length}
                </Badge>
              </Nav.Link>
            </Nav.Item>
          </Nav>

          <div style={{ color: "#666", fontSize: "0.95rem" }}>
            {activeTab === "registered"
              ? "Здесь отображаются клиенты, которые зарегистрированы в системе и имеют публичный профиль."
              : "Здесь отображаются клиенты, которых вы добавили только для учета в своей базе."}
          </div>
        </Card.Body>
      </Card>

      {pageLoading && (
        <div className="mb-3 text-muted" style={{ fontSize: "0.95rem" }}>
          Обновление списка...
        </div>
      )}

      {paginatedClients.length > 0 ? (
        <>
          <Table striped bordered hover responsive className="align-middle">
            <thead>
              <tr>
                <th style={{ minWidth: "70px" }}>#</th>
                <th style={{ minWidth: "280px" }}>Клиент</th>
                <th style={{ minWidth: "220px" }}>Email</th>
                <th style={{ minWidth: "170px" }}>Телефон</th>
                <th style={{ minWidth: "260px" }}>Действия</th>
              </tr>
            </thead>
            <tbody>
              {paginatedClients.map((client, index) => {
                const isRegistered = client.isRegisteredInSystem;

                return (
                  <tr key={client.id || index}>
                    <td>{(currentPage - 1) * pageSize + index + 1}</td>

                    <td>{renderClientNameBlock(client)}</td>

                    <td>{client.email || "-"}</td>

                    <td>{client.phone || "-"}</td>

                    <td>
                      <div className="d-flex flex-wrap gap-2">
                        {isRegistered && (
                          <Button
                            variant="outline-info"
                            size="sm"
                            onClick={() => handleMessageClient(client)}
                            style={{
                              borderRadius: "15px",
                              padding: "5px 10px",
                            }}
                          >
                            <FaEnvelope className="me-1" />
                            Написать
                          </Button>
                        )}

                        {client.canOpenProfile && (
                          <Button
                            variant="outline-primary"
                            size="sm"
                            onClick={() => handleOpenProfile(client)}
                            style={{
                              borderRadius: "15px",
                              padding: "5px 10px",
                            }}
                          >
                            <FaUser className="me-1" />
                            Профиль
                          </Button>
                        )}

                        <Button
                          variant="outline-danger"
                          size="sm"
                          onClick={() => handleShowDeleteModal(client)}
                          style={{
                            borderRadius: "15px",
                            padding: "5px 10px",
                          }}
                        >
                          <FaTrash className="me-1" />
                          {isRegistered ? "Убрать из списка" : "Удалить из базы"}
                        </Button>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </Table>

          {totalPages > 1 && (
            <Pagination className="justify-content-center mt-4 flex-wrap">
              <Pagination.Prev
                onClick={() => handlePageChange(currentPage - 1)}
                disabled={currentPage === 1}
              />

              {[...Array(totalPages).keys()].map((page) => (
                <Pagination.Item
                  key={page + 1}
                  active={page + 1 === currentPage}
                  onClick={() => handlePageChange(page + 1)}
                >
                  {page + 1}
                </Pagination.Item>
              ))}

              <Pagination.Next
                onClick={() => handlePageChange(currentPage + 1)}
                disabled={currentPage === totalPages}
              />
            </Pagination>
          )}
        </>
      ) : (
        <Alert variant="light" className="border">
          {activeTab === "registered"
            ? "У вас пока нет клиентов, зарегистрированных в системе."
            : "В вашей базе клиентов пока нет записей."}
        </Alert>
      )}

      <Modal show={showAddModal} onHide={handleCloseAddModal} centered>
        <Modal.Header closeButton>
          <Modal.Title>Добавить клиента</Modal.Title>
        </Modal.Header>

        <Modal.Body>
          {addError && <Alert variant="danger">{addError}</Alert>}

          <Form onSubmit={handleAddSubmit}>
            <Form.Group className="mb-3">
              <Form.Label>Тип добавления</Form.Label>

              <div className="d-flex flex-column gap-2">
                <Form.Check
                  type="radio"
                  id="registerInSystemTrue"
                  name="registerInSystemType"
                  label="Зарегистрировать клиента в системе"
                  checked={addFormData.registerInSystem === true}
                  onChange={() =>
                    setAddFormData((prev) => ({
                      ...prev,
                      registerInSystem: true,
                    }))
                  }
                />

                <Form.Check
                  type="radio"
                  id="registerInSystemFalse"
                  name="registerInSystemType"
                  label="Добавить только в базу клиентов"
                  checked={addFormData.registerInSystem === false}
                  onChange={() =>
                    setAddFormData((prev) => ({
                      ...prev,
                      registerInSystem: false,
                      password: "",
                    }))
                  }
                />
              </div>
            </Form.Group>

            <Form.Group className="mb-3" controlId="formFirstName">
              <Form.Label>Имя *</Form.Label>
              <Form.Control
                type="text"
                name="firstName"
                value={addFormData.firstName}
                onChange={handleAddInputChange}
                placeholder="Введите имя"
                required
              />
            </Form.Group>

            <Form.Group className="mb-3" controlId="formLastName">
              <Form.Label>Фамилия *</Form.Label>
              <Form.Control
                type="text"
                name="lastName"
                value={addFormData.lastName}
                onChange={handleAddInputChange}
                placeholder="Введите фамилию"
                required
              />
            </Form.Group>

            <Form.Group className="mb-3" controlId="formEmail">
              <Form.Label>
                Email {addFormData.registerInSystem ? "*" : "(необязательно)"}
              </Form.Label>
              <Form.Control
                type="email"
                name="email"
                value={addFormData.email}
                onChange={handleAddInputChange}
                placeholder="Введите email"
                required={addFormData.registerInSystem}
                isInvalid={emailExists}
              />
              <Form.Control.Feedback type="invalid">
                Этот email уже используется.
              </Form.Control.Feedback>
              {checkingEmail && (
                <div className="text-muted mt-1" style={{ fontSize: "0.9rem" }}>
                  Проверка email...
                </div>
              )}
            </Form.Group>

            <Form.Group className="mb-3" controlId="formPhone">
              <Form.Label>Телефон</Form.Label>
              <Form.Control
                type="text"
                name="phone"
                value={addFormData.phone}
                onChange={handleAddInputChange}
                placeholder="Введите телефон (например, +79991234567 или 89991234567)"
                isInvalid={
                  !!addFormData.phone.trim() &&
                  !isValidRussianPhone(addFormData.phone)
                }
              />
              <Form.Control.Feedback type="invalid">
                Номер телефона должен быть в формате +7xxxxxxxxxx или 8xxxxxxxxxx.
              </Form.Control.Feedback>
            </Form.Group>

            {addFormData.registerInSystem && (
              <Form.Group className="mb-3" controlId="formPassword">
                <Form.Label>Пароль *</Form.Label>
                <Form.Control
                  type="password"
                  name="password"
                  value={addFormData.password}
                  onChange={handleAddInputChange}
                  placeholder="Введите пароль"
                  required
                />
                <Form.Text muted>Минимум 6 символов.</Form.Text>
              </Form.Group>
            )}

            <div className="d-flex justify-content-end gap-2">
              <Button variant="outline-secondary" onClick={handleCloseAddModal}>
                Отмена
              </Button>

              <Button
                variant="primary"
                type="submit"
                disabled={
                  addLoading ||
                  checkingEmail ||
                  emailExists ||
                  (!!addFormData.phone.trim() &&
                    !isValidRussianPhone(addFormData.phone))
                }
              >
                {addLoading ? (
                  <>
                    <Spinner animation="border" size="sm" className="me-2" />
                    Сохранение...
                  </>
                ) : addFormData.registerInSystem ? (
                  <>
                    <FaUserCheck className="me-2" />
                    Зарегистрировать
                  </>
                ) : (
                  <>
                    <FaUserPlus className="me-2" />
                    Добавить в базу
                  </>
                )}
              </Button>
            </div>
          </Form>
        </Modal.Body>
      </Modal>

      <Modal
        show={showDeleteModal}
        onHide={handleCloseDeleteModal}
        centered
        size="sm"
      >
        <Modal.Body style={{ padding: "20px", textAlign: "center" }}>
          <h5
            style={{
              fontSize: "1.2rem",
              fontWeight: "700",
              marginBottom: "15px",
              color: "#222",
            }}
          >
            {clientToDelete?.isRegisteredInSystem
              ? "Убрать клиента из списка?"
              : "Удалить клиента из базы?"}
          </h5>

          <p style={{ color: "#666", marginBottom: "20px" }}>
            <strong>
              {clientToDelete?.firstName} {clientToDelete?.lastName}
            </strong>
          </p>

          {clientToDelete?.isRegisteredInSystem ? (
            <>
              <Alert variant="warning" className="text-start">
                Этот клиент зарегистрирован в системе. Его нельзя удалить,
                но можно убрать из вашего списка клиентов.
              </Alert>

              <div className="d-flex flex-column gap-2">
                <Button
                  variant="outline-secondary"
                  onClick={handleRemoveFromList}
                  disabled={deleteLoading}
                  style={{
                    borderRadius: "15px",
                    padding: "8px 15px",
                    fontSize: "0.95rem",
                  }}
                >
                  {deleteLoading ? "Удаление..." : "Убрать из списка"}
                </Button>
              </div>
            </>
          ) : (
            <>
              <Alert variant="secondary" className="text-start">
                Этот клиент хранится только в вашей базе для учета.
                После удаления запись будет полностью убрана из базы клиентов.
              </Alert>

              <div className="d-flex flex-column gap-2">
                <Button
                  variant="danger"
                  onClick={handleDeleteFromBase}
                  disabled={deleteLoading}
                  style={{
                    borderRadius: "15px",
                    padding: "8px 15px",
                    fontSize: "0.95rem",
                  }}
                >
                  {deleteLoading ? "Удаление..." : "Удалить из базы"}
                </Button>
              </div>
            </>
          )}
        </Modal.Body>

        <Modal.Footer
          style={{
            borderTop: "none",
            justifyContent: "center",
            padding: "10px 20px",
          }}
        >
          <Button
            variant="link"
            onClick={handleCloseDeleteModal}
            style={{
              color: "#666",
              textDecoration: "none",
              fontSize: "0.95rem",
            }}
          >
            Отмена
          </Button>
        </Modal.Footer>
      </Modal>
    </Container>
  );
};

export default MyClients;