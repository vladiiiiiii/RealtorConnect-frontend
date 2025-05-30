import React, { useState, useEffect, useContext } from 'react';
import { Container, Button, Table, Alert } from 'react-bootstrap';
import { AuthContext } from '../context/AuthContext';
import { Link } from 'react-router-dom';
import { toast } from 'react-toastify';
import axios from 'axios';
import { FaHome, FaCheck, FaTimes, FaUsers } from 'react-icons/fa';

const AdminJoinRequests = () => {
  const { user, logout } = useContext(AuthContext);
  const [requests, setRequests] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const fetchRequests = async () => {
    if (!user || user.role !== 'Admin') {
      setError('Доступно только для администраторов.');
      setLoading(false);
      return;
    }

    try {
      const response = await axios.get('http://localhost:5000/api/Admin/join-requests', {
        headers: { Authorization: `Bearer ${user.token}` },
      });
      setRequests(response.data || []);
      setError(null);
    } catch (err) {
      console.error('Error fetching requests:', err);
      if (err.response?.status === 401) {
        toast.error('Сессия истекла. Пожалуйста, войдите снова.', { position: 'top-right' });
        logout();
        setError('Сессия истекла. Пожалуйста, войдите снова.');
      } else {
        setError(err.response?.data?.message || 'Не удалось загрузить запросы.');
      }
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchRequests();
  }, [user]);

  const handleApproveRequest = async (requestId) => {
    try {
      await axios.post(
        `http://localhost:5000/api/Admin/join-requests/${requestId}/approve`,
        {},
        {
          headers: { Authorization: `Bearer ${user.token}` },
        }
      );

      setRequests((prev) => prev.filter((r) => r.id !== requestId));
      toast.success('Запрос подтверждён!', { position: 'top-right' });
    } catch (err) {
      console.error('Error approving request:', err);
      toast.error(err.response?.data?.message || 'Ошибка при подтверждении запроса.', {
        position: 'top-right',
      });
    }
  };

  const handleRejectRequest = async (requestId) => {
    try {
      await axios.post(
        `http://localhost:5000/api/Admin/join-requests/${requestId}/reject`,
        {},
        {
          headers: { Authorization: `Bearer ${user.token}` },
        }
      );

      setRequests((prev) => prev.filter((r) => r.id !== requestId));
      toast.success('Запрос отклонён!', { position: 'top-right' });
    } catch (err) {
      console.error('Error rejecting request:', err);
      toast.error(err.response?.data?.message || 'Ошибка при отклонении запроса.', {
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
          Запросы на вступление
        </h1>
        <div>
          <Link to="/admin/realtors">
            <Button
              variant="outline-primary"
              className="me-2"
              style={{ borderRadius: '20px', padding: '8px 16px', fontSize: '1rem' }}
            >
              <FaUsers className="me-1" /> Риэлторы
            </Button>
          </Link>
          <Link to="/admin/groups">
            <Button
              variant="outline-primary"
              className="me-2"
              style={{ borderRadius: '20px', padding: '8px 16px', fontSize: '1rem' }}
            >
              <FaUsers className="me-1" /> Группы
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

      {requests.length > 0 ? (
        <Table striped bordered hover responsive>
          <thead>
            <tr>
              <th>#</th>
              <th>Риэлтор</th>
              <th>Группа</th>
              <th>Статус</th>
              <th>Действия</th>
            </tr>
          </thead>
          <tbody>
            {requests.map((request, index) => (
              <tr key={request.id}>
                <td>{index + 1}</td>
                <td>{request.realtor ? `${request.realtor.firstName} ${request.realtor.lastName}` : 'Неизвестно'}</td>
                <td>{request.group?.name || 'Неизвестно'}</td>
                <td>{request.status}</td>
                <td>
                  {request.status === 'Pending' && (
                    <>
                      <Button
                        variant="outline-success"
                        size="sm"
                        onClick={() => handleApproveRequest(request.id)}
                        className="me-2"
                        style={{ borderRadius: '15px', padding: '5px 10px' }}
                      >
                        <FaCheck className="me-1" /> Подтвердить
                      </Button>
                      <Button
                        variant="outline-danger"
                        size="sm"
                        onClick={() => handleRejectRequest(request.id)}
                        style={{ borderRadius: '15px', padding: '5px 10px' }}
                      >
                        <FaTimes className="me-1" /> Отклонить
                      </Button>
                    </>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </Table>
      ) : (
        <p>Запросов на вступление пока нет.</p>
      )}
    </Container>
  );
};

export default AdminJoinRequests;