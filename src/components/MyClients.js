import React, { useState, useEffect, useContext } from 'react';
import { Container, Button, Modal, Form, Alert, Table, Pagination } from 'react-bootstrap';
import { AuthContext } from '../context/AuthContext';
import { useChat } from '../context/ChatContext';
import { Link } from 'react-router-dom';
import { toast } from 'react-toastify';
import axios from 'axios';
import { FaHome, FaEnvelope, FaTrash } from 'react-icons/fa';

const MyClients = () => {
  const { user, logout } = useContext(AuthContext);
  const { toggleChat, setSelectedChat } = useChat();

  const [clients, setClients] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [totalClients, setTotalClients] = useState(0);
  const [currentPage, setCurrentPage] = useState(1);
  const [pageSize] = useState(10);

  const [showAddModal, setShowAddModal] = useState(false);
  const [addError, setAddError] = useState(null);
  const [emailExists, setEmailExists] = useState(false);
  const [addFormData, setAddFormData] = useState({
    firstName: '',
    lastName: '',
    email: '',
    phone: '',
    password: '',
  });

  const [showDeleteModal, setShowDeleteModal] = useState(false);
  const [clientToDelete, setClientToDelete] = useState(null);

  const fetchClients = async () => {
    if (!user || user.role !== 'Realtor') {
      setError('Доступно только для риэлторов.');
      setLoading(false);
      return;
    }

    try {
      console.log('Fetching clients for page:', currentPage, 'with pageSize:', pageSize);

      const response = await axios.get(
        `http://localhost:5000/api/Clients/my-clients?page=${currentPage}&pageSize=${pageSize}`,
        {
          headers: {
            Authorization: `Bearer ${user.token}`,
          },
        }
      );

      console.log('API response:', response.data);

      const fetchedClients = response.data.clients || [];
      const totalCount = response.data.totalCount || 0;

      if (!Array.isArray(fetchedClients)) {
        throw new Error('Некорректный формат данных: clients должен быть массивом.');
      }

      setClients(fetchedClients);
      setTotalClients(totalCount);
      setError(null);

      console.log('Updated state - clients:', fetchedClients, 'totalClients:', totalCount);
    } catch (err) {
      console.error('Error fetching clients:', err);
      if (err.response?.status === 401) {
        toast.error('Сессия истекла. Пожалуйста, войдите снова.', { position: 'top-right' });
        logout();
        setError('Сессия истекла. Пожалуйста, войдите снова.');
      } else {
        setError(err.response?.data?.message || 'Не удалось загрузить список клиентов.');
      }
    } finally {
      setLoading(false);
      console.log('Loading set to false');
    }
  };

  useEffect(() => {
    console.log('useEffect triggered with user:', user, 'currentPage:', currentPage);
    fetchClients();
  }, [user, currentPage, pageSize]);

  useEffect(() => {
    console.log('Clients state updated:', clients);
  }, [clients]);

  const handleShowAddModal = () => setShowAddModal(true);
  const handleCloseAddModal = () => {
    setShowAddModal(false);
    setAddError(null);
    setEmailExists(false);
    setAddFormData({ firstName: '', lastName: '', email: '', phone: '', password: '' });
  };

  const handleAddInputChange = (e) => {
    const { name, value } = e.target;
    setAddFormData({ ...addFormData, [name]: value });

    if (name === 'email') {
      checkEmail(value);
    }
  };

  const checkEmail = async (email) => {
    if (!email) {
      setEmailExists(false);
      return;
    }

    try {
      const response = await axios.get(
        `http://localhost:5000/api/Clients/check-email?email=${encodeURIComponent(email)}`,
        {
          headers: {
            Authorization: `Bearer ${user.token}`,
          },
        }
      );

      setEmailExists(response.data.Exists);
    } catch (err) {
      console.error('Error checking email:', err);
      if (err.response?.status === 401) {
        toast.error('Сессия истекла. Пожалуйста, войдите снова.', { position: 'top-right' });
        logout();
        setAddError('Сессия истекла. Пожалуйста, войдите снова.');
      } else {
        setAddError('Не удалось проверить email. Попробуйте позже.');
      }
    }
  };

  const handleAddSubmit = async (e) => {
    e.preventDefault();
    setAddError(null);

    if (!addFormData.firstName || !addFormData.lastName || !addFormData.email || !addFormData.password) {
      setAddError('Пожалуйста, заполните все обязательные поля (имя, фамилия, email, пароль).');
      return;
    }

    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(addFormData.email)) {
      setAddError('Некорректный формат email.');
      return;
    }

    if (emailExists) {
      setAddError('Этот email уже используется.');
      return;
    }

    const phoneRegex = /^(?:\+7|8)\d{10}$/;
    if (addFormData.phone && !phoneRegex.test(addFormData.phone.replace(/[^0-9+]/g, ''))) {
      setAddError('Номер телефона должен быть в формате +7xxxxxxxxxx или 8xxxxxxxxxx.');
      return;
    }

    if (addFormData.password.length < 6) {
      setAddError('Пароль должен содержать минимум 6 символов.');
      return;
    }

    try {
      const newClient = {
        firstName: addFormData.firstName,
        lastName: addFormData.lastName,
        email: addFormData.email,
        phone: addFormData.phone || null,
        password: addFormData.password,
        role: 'Client',
        createdAt: new Date().toISOString(),
      };

      await axios.post('http://localhost:5000/api/Clients', newClient, {
        headers: {
          Authorization: `Bearer ${user.token}`,
        },
      });

      toast.success('Клиент успешно добавлен!', { position: 'top-right' });
      handleCloseAddModal();
      await fetchClients();
    } catch (err) {
      console.error('Error adding client:', err);
      if (err.response?.status === 401) {
        toast.error('Сессия истекла. Пожалуйста, войдите снова.', { position: 'top-right' });
        logout();
        setAddError('Сессия истекла. Пожалуйста, войдите снова.');
      } else {
        setAddError(err.response?.data?.message || 'Ошибка при добавлении клиента.');
      }
    }
  };

  const handleShowDeleteModal = (client) => {
    if (!client || !client.id) {
      toast.error('Не удалось определить клиента для удаления.', { position: 'top-right' });
      return;
    }
    setClientToDelete(client);
    setShowDeleteModal(true);
  };

  const handleCloseDeleteModal = () => {
    setShowDeleteModal(false);
    setClientToDelete(null);
  };

  const handleRemoveFromList = async () => {
    if (!clientToDelete || !clientToDelete.id) {
      toast.error('Не удалось определить клиента для удаления.', { position: 'top-right' });
      handleCloseDeleteModal();
      return;
    }

    try {
      await axios.delete(`http://localhost:5000/api/Clients/${clientToDelete.id}/remove-from-realtor`, {
        headers: {
          Authorization: `Bearer ${user.token}`,
        },
      });

      setClients((prevClients) => prevClients.filter((client) => client.id !== clientToDelete.id));
      setTotalClients((prev) => prev - 1);

      toast.success('Клиент удалён из вашего списка!', { position: 'top-right' });
      handleCloseDeleteModal();
    } catch (err) {
      console.error('Error removing client from list:', err);
      if (err.response?.status === 401) {
        toast.error('Сессия истекла. Пожалуйста, войдите снова.', { position: 'top-right' });
        logout();
      } else {
        toast.error(err.response?.data?.message || 'Ошибка при удалении клиента из списка.', {
          position: 'top-right',
        });
      }
    }
  };

  const handleDeleteFromSystem = async () => {
    if (!clientToDelete || !clientToDelete.id) {
      toast.error('Не удалось определить клиента для удаления.', { position: 'top-right' });
      handleCloseDeleteModal();
      return;
    }

    try {
      await axios.delete(`http://localhost:5000/api/Clients/${clientToDelete.id}`, {
        headers: {
          Authorization: `Bearer ${user.token}`,
        },
      });

      setClients((prevClients) => prevClients.filter((client) => client.id !== clientToDelete.id));
      setTotalClients((prev) => prev - 1);

      toast.success('Клиент полностью удалён из системы!', { position: 'top-right' });
      handleCloseDeleteModal();
    } catch (err) {
      console.error('Error deleting client from system:', err);
      if (err.response?.status === 401) {
        toast.error('Сессия истекла. Пожалуйста, войдите снова.', { position: 'top-right' });
        logout();
      } else {
        toast.error(err.response?.data?.message || 'Ошибка при удалении клиента из системы.', {
          position: 'top-right',
        });
      }
    }
  };

  const handleMessageClient = (client) => {
    toggleChat();
    setSelectedChat({
      receiverId: client.id,
      receiverName: `${client.firstName} ${client.lastName}`,
      receiverType: 'Client',
    });
  };

  const handlePageChange = (page) => {
    setCurrentPage(page);
    setLoading(true);
    console.log('Page changed to:', page);
  };

  const totalPages = Math.ceil(totalClients / pageSize);
  console.log('Rendering with clients:', clients, 'totalClients:', totalClients, 'totalPages:', totalPages);

  if (!user || user.role !== 'Realtor') {
    console.log('Rendering: User not a Realtor');
    return (
      <Container className="my-5">
        <Alert variant="danger">Эта страница доступна только для риэлторов.</Alert>
      </Container>
    );
  }

  if (loading) {
    console.log('Rendering: Loading state');
    return (
      <Container className="my-5">
        <p>Загрузка...</p>
      </Container>
    );
  }

  if (error) {
    console.log('Rendering: Error state:', error);
    return (
      <Container className="my-5">
        <Alert variant="danger">{error}</Alert>
      </Container>
    );
  }

  console.log('Rendering: Main content with clients:', clients);

  return (
    <Container className="my-5">
      <div className="d-flex justify-content-between align-items-center mb-4">
        <h1 style={{ fontSize: '2rem', fontWeight: 'bold', color: '#333' }}>
          Мои клиенты
        </h1>
        <div>
          <Button
            variant="outline-primary"
            onClick={handleShowAddModal}
            className="me-2"
            style={{
              borderRadius: '20px',
              padding: '8px 16px',
              fontSize: '1rem',
            }}
          >
            Добавить клиента
          </Button>
          <Link to="/">
            <Button
              variant="outline-secondary"
              style={{
                borderRadius: '20px',
                padding: '8px 16px',
                fontSize: '1rem',
              }}
            >
              <FaHome className="me-1" /> На главную
            </Button>
          </Link>
        </div>
      </div>

      {clients.length > 0 ? (
        <>
          <Table striped bordered hover responsive>
            <thead>
              <tr>
                <th>#</th>
                <th>Имя</th>
                <th>Фамилия</th>
                <th>Email</th>
                <th>Телефон</th>
                <th>Действия</th>
              </tr>
            </thead>
            <tbody>
              {clients.map((client, index) => (
                <tr key={client.id || index}>
                  <td>{(currentPage - 1) * pageSize + index + 1}</td>
                  <td>{client.firstName || '-'}</td>
                  <td>{client.lastName || '-'}</td>
                  <td>{client.email || '-'}</td>
                  <td>{client.phone || '-'}</td>
                  <td>
                    <Button
                      variant="outline-info"
                      size="sm"
                      onClick={() => handleMessageClient(client)}
                      className="me-2"
                      style={{
                        borderRadius: '15px',
                        padding: '5px 10px',
                      }}
                    >
                      <FaEnvelope className="me-1" /> Написать
                    </Button>
                    <Button
                      variant="outline-danger"
                      size="sm"
                      onClick={() => handleShowDeleteModal(client)}
                      style={{
                        borderRadius: '15px',
                        padding: '5px 10px',
                      }}
                    >
                      <FaTrash className="me-1" /> Удалить
                    </Button>
                  </td>
                </tr>
              ))}
            </tbody>
          </Table>

          <Pagination className="justify-content-center mt-4">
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
        </>
      ) : (
        <p>У вас пока нет клиентов. Добавьте первого клиента!</p>
      )}

      <Modal show={showAddModal} onHide={handleCloseAddModal}>
        <Modal.Header closeButton>
          <Modal.Title>Добавить клиента</Modal.Title>
        </Modal.Header>
        <Modal.Body>
          {addError && <Alert variant="danger">{addError}</Alert>}
          {emailExists && <Alert variant="warning">Этот email уже используется.</Alert>}
          <Form onSubmit={handleAddSubmit}>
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
              <Form.Label>Email *</Form.Label>
              <Form.Control
                type="email"
                name="email"
                value={addFormData.email}
                onChange={handleAddInputChange}
                placeholder="Введите email"
                required
                isInvalid={emailExists}
              />
              <Form.Control.Feedback type="invalid">
                Этот email уже используется.
              </Form.Control.Feedback>
            </Form.Group>

            <Form.Group className="mb-3" controlId="formPhone">
              <Form.Label>Телефон</Form.Label>
              <Form.Control
                type="text"
                name="phone"
                value={addFormData.phone}
                onChange={handleAddInputChange}
                placeholder="Введите телефон (например, +7xxxxxxxxxx)"
              />
            </Form.Group>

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
            </Form.Group>

            <Button variant="primary" type="submit" disabled={emailExists}>
              Добавить
            </Button>
          </Form>
        </Modal.Body>
      </Modal>

      <Modal
        show={showDeleteModal}
        onHide={handleCloseDeleteModal}
        centered
        size="sm"
        dialogClassName="custom-delete-modal"
      >
        <Modal.Body style={{ padding: '20px', textAlign: 'center' }}>
          <h5 style={{ fontSize: '1.25rem', fontWeight: 'bold', marginBottom: '15px' }}>
            Удалить клиента{' '}
            <strong>
              {clientToDelete?.firstName} {clientToDelete?.lastName}
            </strong>
            ?
          </h5>
          <p style={{ color: '#666', marginBottom: '20px' }}>
            Выберите действие:
          </p>
          <div className="d-flex flex-column gap-2">
            <Button
              variant="outline-secondary"
              onClick={handleRemoveFromList}
              style={{
                borderRadius: '15px',
                padding: '8px 15px',
                fontSize: '0.9rem',
              }}
            >
              Удалить из списка
            </Button>
            <Button
              variant="danger"
              onClick={handleDeleteFromSystem}
              style={{
                borderRadius: '15px',
                padding: '8px 15px',
                fontSize: '0.9rem',
              }}
            >
              Удалить из системы
            </Button>
          </div>
        </Modal.Body>
        <Modal.Footer style={{ borderTop: 'none', justifyContent: 'center', padding: '10px 20px' }}>
          <Button
            variant="link"
            onClick={handleCloseDeleteModal}
            style={{
              color: '#666',
              textDecoration: 'none',
              fontSize: '0.9rem',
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