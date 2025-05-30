import React, { useState, useEffect, useContext } from 'react';
import { Container, Button, Table, Modal, Form, Alert } from 'react-bootstrap';
import { AuthContext } from '../context/AuthContext';
import { Link } from 'react-router-dom';
import { toast } from 'react-toastify';
import axios from 'axios';
import { FaHome, FaTrash, FaUsers } from 'react-icons/fa';

const AdminRealtors = () => {
  const { user, logout } = useContext(AuthContext);
  const [realtors, setRealtors] = useState([]);
  const [groups, setGroups] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const [showAssignModal, setShowAssignModal] = useState(false);
  const [showDeleteModal, setShowDeleteModal] = useState(false);
  const [selectedRealtor, setSelectedRealtor] = useState(null);
  const [selectedGroupId, setSelectedGroupId] = useState('');

  const fetchRealtorsAndGroups = async () => {
    if (!user || user.role !== 'Admin') {
      setError('Доступно только для администраторов.');
      setLoading(false);
      return;
    }

    try {
      // Получаем риэлторов
      const realtorsResponse = await axios.get('http://localhost:5000/api/Admin/users', {
        headers: { Authorization: `Bearer ${user.token}` },
      });
      console.log('Realtors response:', realtorsResponse.data); // Для отладки
      const fetchedRealtors = realtorsResponse.data.realtors || [];
      setRealtors(fetchedRealtors);

      // Получаем группы
      const groupsResponse = await axios.get('http://localhost:5000/api/Admin/groups', {
        headers: { Authorization: `Bearer ${user.token}` },
      });
      console.log('Groups response:', groupsResponse.data); // Для отладки
      setGroups(groupsResponse.data || []);

      setError(null);
    } catch (err) {
      console.error('Error fetching data:', err);
      if (err.response?.status === 401) {
        toast.error('Сессия истекла. Пожалуйста, войдите снова.', { position: 'top-right' });
        logout();
        setError('Сессия истекла. Пожалуйста, войдите снова.');
      } else {
        setError(err.response?.data?.message || 'Не удалось загрузить данные.');
      }
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchRealtorsAndGroups();
  }, [user]);

  const handleShowAssignModal = (realtor) => {
    setSelectedRealtor(realtor);
    setSelectedGroupId(realtor.groupId || '');
    setShowAssignModal(true);
  };

  const handleCloseAssignModal = () => {
    setShowAssignModal(false);
    setSelectedRealtor(null);
    setSelectedGroupId('');
  };

  const handleAssignRealtor = async () => {
    if (!selectedRealtor || !selectedGroupId) {
      toast.error('Выберите группу.', { position: 'top-right' });
      return;
    }

    try {
      await axios.post(
        `http://localhost:5000/api/Admin/groups/${selectedGroupId}/realtors/${selectedRealtor.id}`,
        {},
        {
          headers: { Authorization: `Bearer ${user.token}` },
        }
      );

      toast.success('Риэлтор назначен в группу!', { position: 'top-right' });
      handleCloseAssignModal();
      fetchRealtorsAndGroups();
    } catch (err) {
      console.error('Error assigning realtor:', err);
      toast.error(err.response?.data?.message || 'Ошибка при назначении риэлтора.', {
        position: 'top-right',
      });
    }
  };

  const handleShowDeleteModal = (realtor) => {
    setSelectedRealtor(realtor);
    setShowDeleteModal(true);
  };

  const handleCloseDeleteModal = () => {
    setShowDeleteModal(false);
    setSelectedRealtor(null);
  };

  const handleDeleteRealtor = async () => {
    if (!selectedRealtor) return;

    try {
      await axios.delete(`http://localhost:5000/api/Realtors/${selectedRealtor.id}`, {
        headers: { Authorization: `Bearer ${user.token}` },
      });

      setRealtors((prev) => prev.filter((r) => r.id !== selectedRealtor.id));
      toast.success('Риэлтор удалён!', { position: 'top-right' });

      // Устанавливаем флаг в localStorage для обновления списка квартир
      localStorage.setItem('refreshApartments', 'true');

      handleCloseDeleteModal();
    } catch (err) {
      console.error('Error deleting realtor:', err);
      toast.error(err.response?.data?.message || 'Ошибка при удалении риэлтора.', {
        position: 'top-right',
      });
    }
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
          Список риэлторов
        </h1>
        <div>
          <Link to="/admin/groups">
            <Button
              variant="outline-primary"
              className="me-2"
              style={{ borderRadius: '20px', padding: '8px 16px', fontSize: '1rem' }}
            >
              <FaUsers className="me-1" /> Группы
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

      {realtors.length > 0 ? (
        <Table striped bordered hover responsive>
          <thead>
            <tr>
              <th>#</th>
              <th>Имя</th>
              <th>Фамилия</th>
              <th>Email</th>
              <th>Группа</th>
              <th>Действия</th>
            </tr>
          </thead>
          <tbody>
            {realtors.map((realtor, index) => (
              <tr key={realtor.id}>
                <td>{index + 1}</td>
                <td>{realtor.firstName || '-'}</td>
                <td>{realtor.lastName || '-'}</td>
                <td>{realtor.email || '-'}</td>
                <td>{realtor.group ? realtor.group.name : 'Нет группы'}</td>
                <td>
                  <Button
                    variant="outline-primary"
                    size="sm"
                    onClick={() => handleShowAssignModal(realtor)}
                    className="me-2"
                    style={{ borderRadius: '15px', padding: '5px 10px' }}
                  >
                    Назначить в группу
                  </Button>
                  <Button
                    variant="outline-danger"
                    size="sm"
                    onClick={() => handleShowDeleteModal(realtor)}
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
        <p>Риэлторов пока нет. Убедитесь, что риэлторы зарегистрированы в системе.</p>
      )}

      <Modal show={showAssignModal} onHide={handleCloseAssignModal}>
        <Modal.Header closeButton>
          <Modal.Title>Назначить риэлтора в группу</Modal.Title>
        </Modal.Header>
        <Modal.Body>
          <Form>
            <Form.Group className="mb-3">
              <Form.Label>Риэлтор</Form.Label>
              <Form.Control
                type="text"
                value={selectedRealtor ? `${selectedRealtor.firstName} ${selectedRealtor.lastName}` : ''}
                disabled
              />
            </Form.Group>
            <Form.Group className="mb-3">
              <Form.Label>Группа</Form.Label>
              <Form.Select
                value={selectedGroupId}
                onChange={(e) => setSelectedGroupId(e.target.value)}
              >
                <option value="">Выберите группу</option>
                {groups.map((group) => (
                  <option key={group.id} value={group.id}>
                    {group.name}
                  </option>
                ))}
              </Form.Select>
            </Form.Group>
          </Form>
        </Modal.Body>
        <Modal.Footer>
          <Button variant="secondary" onClick={handleCloseAssignModal}>
            Отмена
          </Button>
          <Button variant="primary" onClick={handleAssignRealtor}>
            Назначить
          </Button>
        </Modal.Footer>
      </Modal>

      <Modal show={showDeleteModal} onHide={handleCloseDeleteModal} centered size="sm">
        <Modal.Body style={{ padding: '20px', textAlign: 'center' }}>
          <h5 style={{ fontSize: '1.25rem', fontWeight: 'bold', marginBottom: '15px' }}>
            Удалить риэлтора{' '}
            <strong>
              {selectedRealtor?.firstName} {selectedRealtor?.lastName}
            </strong>
            ?
          </h5>
          <p style={{ color: '#666', marginBottom: '20px' }}>
            Это действие нельзя отменить.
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
              onClick={handleDeleteRealtor}
              style={{ borderRadius: '15px', padding: '8px 15px', fontSize: '0.9rem' }}
            >
              Удалить
            </Button>
          </div>
        </Modal.Body>
      </Modal>
    </Container>
  );
};

export default AdminRealtors;