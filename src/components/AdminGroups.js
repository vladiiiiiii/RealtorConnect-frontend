import React, { useState, useEffect, useContext } from 'react';
import { Container, Button, Table, Modal, Form, Alert } from 'react-bootstrap';
import { AuthContext } from '../context/AuthContext';
import { Link } from 'react-router-dom';
import { toast } from 'react-toastify';
import axios from 'axios';
import { FaHome, FaPlus, FaTrash, FaUsers, FaEye } from 'react-icons/fa';

const AdminGroups = () => {
  const { user, logout } = useContext(AuthContext);
  const [groups, setGroups] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const [showCreateModal, setShowCreateModal] = useState(false);
  const [showDeleteModal, setShowDeleteModal] = useState(false);
  const [showRealtorsModal, setShowRealtorsModal] = useState(false); // Новое состояние для модального окна риэлторов
  const [newGroupName, setNewGroupName] = useState('');
  const [selectedGroup, setSelectedGroup] = useState(null);
  const [realtors, setRealtors] = useState([]); // Состояние для хранения риэлторов группы

  const fetchGroups = async () => {
    if (!user || user.role !== 'Admin') {
      setError('Доступно только для администраторов.');
      setLoading(false);
      return;
    }

    try {
      const response = await axios.get('http://localhost:5000/api/Admin/groups', {
        headers: { Authorization: `Bearer ${user.token}` },
      });
      setGroups(response.data || []);
      setError(null);
    } catch (err) {
      console.error('Error fetching groups:', err);
      if (err.response?.status === 401) {
        toast.error('Сессия истекла. Пожалуйста, войдите снова.', { position: 'top-right' });
        logout();
        setError('Сессия истекла. Пожалуйста, войдите снова.');
      } else {
        setError(err.response?.data?.message || 'Не удалось загрузить группы.');
      }
    } finally {
      setLoading(false);
    }
  };

  const fetchRealtorsInGroup = async (groupId) => {
    try {
      const response = await axios.get(`http://localhost:5000/api/Admin/groups/${groupId}/realtors`, {
        headers: { Authorization: `Bearer ${user.token}` },
      });
      setRealtors(response.data || []);
    } catch (err) {
      console.error('Error fetching realtors in group:', err);
      toast.error(err.response?.data?.message || 'Не удалось загрузить риэлторов группы.', {
        position: 'top-right',
      });
    }
  };

  useEffect(() => {
    fetchGroups();
  }, [user]);

  const handleShowCreateModal = () => setShowCreateModal(true);
  const handleCloseCreateModal = () => {
    setShowCreateModal(false);
    setNewGroupName('');
  };

  const handleCreateGroup = async () => {
    if (!newGroupName.trim()) {
      toast.error('Название группы не может быть пустым.', { position: 'top-right' });
      return;
    }

    try {
      await axios.post(
        'http://localhost:5000/api/Admin/groups',
        { name: newGroupName },
        {
          headers: { Authorization: `Bearer ${user.token}` },
        }
      );

      toast.success('Группа создана!', { position: 'top-right' });
      handleCloseCreateModal();
      fetchGroups();
    } catch (err) {
      console.error('Error creating group:', err);
      toast.error(err.response?.data?.message || 'Ошибка при создании группы.', {
        position: 'top-right',
      });
    }
  };

  const handleShowDeleteModal = (group) => {
    setSelectedGroup(group);
    setShowDeleteModal(true);
  };

  const handleCloseDeleteModal = () => {
    setShowDeleteModal(false);
    setSelectedGroup(null);
  };

  const handleDeleteGroup = async () => {
    if (!selectedGroup) return;

    try {
      await axios.delete(`http://localhost:5000/api/Admin/groups/${selectedGroup.id}`, {
        headers: { Authorization: `Bearer ${user.token}` },
      });

      setGroups((prev) => prev.filter((g) => g.id !== selectedGroup.id));
      toast.success('Группа удалена!', { position: 'top-right' });
      handleCloseDeleteModal();
    } catch (err) {
      console.error('Error deleting group:', err);
      toast.error(err.response?.data?.message || 'Ошибка при удалении группы.', {
        position: 'top-right',
      });
    }
  };

  const handleShowRealtorsModal = (group) => {
    setSelectedGroup(group);
    fetchRealtorsInGroup(group.id); // Загружаем риэлторов группы
    setShowRealtorsModal(true);
  };

  const handleCloseRealtorsModal = () => {
    setShowRealtorsModal(false);
    setSelectedGroup(null);
    setRealtors([]); // Очищаем список риэлторов
  };

  if (!user || user.role !== 'Admin') {
    return (
      <Container className="my-5">
        <Alert variant="danger">Эта страница доступна только для администраторов.</Alert>
      </Container>
    );
  }

  if (loading) {
    return (
      <Container className="my-5">
        <p>Загрузка...</p>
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
      <div className="d-flex justify-content-between align-items-center mb-4">
        <h1 style={{ fontSize: '2rem', fontWeight: 'bold', color: '#333' }}>
          Группы риэлторов
        </h1>
        <div>
          <Button
            variant="outline-primary"
            onClick={handleShowCreateModal}
            className="me-2"
            style={{ borderRadius: '20px', padding: '8px 16px', fontSize: '1rem' }}
          >
            <FaPlus className="me-1" /> Создать группу
          </Button>
          <Link to="/admin/realtors">
            <Button
              variant="outline-primary"
              className="me-2"
              style={{ borderRadius: '20px', padding: '8px 16px', fontSize: '1rem' }}
            >
              <FaUsers className="me-1" /> Риэлторы
            </Button>
          </Link>
          <Link to="/admin/join-requests">
            <Button
              variant="outline-primary"
              className="me-2"
              style={{ borderRadius: '20px', padding: '8px 16px', fontSize: '1rem' }}
            >
              <FaUsers className="me-1" /> Запросы на вступление
            </Button>
          </Link>
          <Link to="/admin/apartments">
            <Button
              variant="outline-primary"
              className="me-2"
              style={{ borderRadius: '20px', padding: '8px 16px', fontSize: '1rem' }}
            >
              Квартиры
            </Button>
          </Link>
          <Link to="/">
            <Button
              variant="outline-secondary"
              style={{ borderRadius: '20px', padding: '8px 16px', fontSize: '1rem' }}
            >
              <FaHome className="me-1" /> На главную
            </Button>
          </Link>
        </div>
      </div>

      {groups.length > 0 ? (
        <Table striped bordered hover responsive>
          <thead>
            <tr>
              <th>#</th>
              <th>Название группы</th>
              <th>Количество риэлторов</th>
              <th>Действия</th>
            </tr>
          </thead>
          <tbody>
            {groups.map((group, index) => (
              <tr key={group.id}>
                <td>{index + 1}</td>
                <td>{group.name}</td>
                <td>{group.realtors?.length || 0}</td>
                <td>
                  <Button
                    variant="outline-primary"
                    size="sm"
                    onClick={() => handleShowRealtorsModal(group)}
                    className="me-2"
                    style={{ borderRadius: '15px', padding: '5px 10px' }}
                  >
                    <FaEye className="me-1" /> Просмотреть риэлторов
                  </Button>
                  <Button
                    variant="outline-danger"
                    size="sm"
                    onClick={() => handleShowDeleteModal(group)}
                    style={{ borderRadius: '15px', padding: '5px 10px' }}
                  >
                    <FaTrash className="me-1" /> Удалить
                  </Button>
                </td>
              </tr>
            ))}
          </tbody>
        </Table>
      ) : (
        <p>Групп пока нет. Создайте первую группу!</p>
      )}

      <Modal show={showCreateModal} onHide={handleCloseCreateModal}>
        <Modal.Header closeButton>
          <Modal.Title>Создать группу</Modal.Title>
        </Modal.Header>
        <Modal.Body>
          <Form>
            <Form.Group className="mb-3">
              <Form.Label>Название группы</Form.Label>
              <Form.Control
                type="text"
                value={newGroupName}
                onChange={(e) => setNewGroupName(e.target.value)}
                placeholder="Введите название группы"
              />
            </Form.Group>
          </Form>
        </Modal.Body>
        <Modal.Footer>
          <Button variant="secondary" onClick={handleCloseCreateModal}>
            Отмена
          </Button>
          <Button variant="primary" onClick={handleCreateGroup}>
            Создать
          </Button>
        </Modal.Footer>
      </Modal>

      <Modal show={showDeleteModal} onHide={handleCloseDeleteModal} centered size="sm">
        <Modal.Body style={{ padding: '20px', textAlign: 'center' }}>
          <h5 style={{ fontSize: '1.25rem', fontWeight: 'bold', marginBottom: '15px' }}>
            Удалить группу <strong>{selectedGroup?.name}</strong>?
          </h5>
          <p style={{ color: '#666', marginBottom: '20px' }}>
            Все риэлторы из группы будут отвязаны.
          </p>
          <div className="d-flex justify-content-center gap-2">
            <Button
              variant="secondary"
              onClick={handleCloseDeleteModal}
              style={{ borderRadius: '15px', padding: '8px 15px', fontSize: '0.9rem' }}
            >
              Отмена
            </Button>
            <Button
              variant="danger"
              onClick={handleDeleteGroup}
              style={{ borderRadius: '15px', padding: '8px 15px', fontSize: '0.9rem' }}
            >
              Удалить
            </Button>
          </div>
        </Modal.Body>
      </Modal>

      <Modal show={showRealtorsModal} onHide={handleCloseRealtorsModal}>
        <Modal.Header closeButton>
          <Modal.Title>Риэлторы группы {selectedGroup?.name}</Modal.Title>
        </Modal.Header>
        <Modal.Body>
          {realtors.length > 0 ? (
            <Table striped bordered hover responsive>
              <thead>
                <tr>
                  <th>#</th>
                  <th>Имя</th>
                  <th>Фамилия</th>
                  <th>Email</th>
                </tr>
              </thead>
              <tbody>
                {realtors.map((realtor, index) => (
                  <tr key={realtor.id}>
                    <td>{index + 1}</td>
                    <td>{realtor.firstName || '-'}</td>
                    <td>{realtor.lastName || '-'}</td>
                    <td>{realtor.email || '-'}</td>
                  </tr>
                ))}
              </tbody>
            </Table>
          ) : (
            <p>В этой группе пока нет риэлторов.</p>
          )}
        </Modal.Body>
        <Modal.Footer>
          <Button variant="secondary" onClick={handleCloseRealtorsModal}>
            Закрыть
          </Button>
        </Modal.Footer>
      </Modal>
    </Container>
  );
};

export default AdminGroups;