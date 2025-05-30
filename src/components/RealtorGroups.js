import React, { useState, useEffect, useContext } from 'react';
import { Container, Button, Table, Alert } from 'react-bootstrap';
import { AuthContext } from '../context/AuthContext';
import { Link } from 'react-router-dom';
import { toast } from 'react-toastify';
import axios from 'axios';
import { FaHome, FaUsers, FaPaperPlane, FaBuilding, FaSignOutAlt } from 'react-icons/fa';

const RealtorGroups = () => {
  const { user, logout } = useContext(AuthContext);
  const [groups, setGroups] = useState([]);
  const [currentGroup, setCurrentGroup] = useState(null); // Для хранения текущей группы риэлтора
  const [groupId, setGroupId] = useState(null); // Локальное состояние для groupId
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const fetchGroups = async () => {
    if (!user || user.role !== 'Realtor') {
      setError('Доступно только для риэлторов.');
      setLoading(false);
      return;
    }

    try {
      const response = await axios.get('http://localhost:5000/api/RealtorGroups', {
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
    }
  };

  const fetchUserProfile = async () => {
    if (!user) return null;

    try {
      const response = await axios.get(`http://localhost:5000/api/Realtors/${user.id}`, {
        headers: { Authorization: `Bearer ${user.token}` },
      });
      setGroupId(response.data.groupId); // Обновляем локальное состояние
      return response.data.groupId;
    } catch (err) {
      console.error('Error fetching user profile:', err);
      toast.error('Не удалось обновить данные профиля.', { position: 'top-right' });
      return null;
    }
  };

  const fetchCurrentGroup = async (groupId) => {
    if (!groupId) return;

    try {
      const response = await axios.get('http://localhost:5000/api/RealtorGroups', {
        headers: { Authorization: `Bearer ${user.token}` },
      });
      const group = response.data.find(g => g.id === groupId);
      setCurrentGroup(group || null);
    } catch (err) {
      console.error('Error fetching current group:', err);
      toast.error('Не удалось загрузить информацию о вашей группе.', { position: 'top-right' });
    }
  };

  useEffect(() => {
    const loadData = async () => {
      if (!user) {
        setError('Пользователь не авторизован.');
        setLoading(false);
        return;
      }

      setLoading(true);
      const fetchedGroupId = await fetchUserProfile();
      await fetchCurrentGroup(fetchedGroupId);
      await fetchGroups();
      setLoading(false);
    };

    loadData();
  }, [user]); // Зависимость только от user, groupId теперь локальное состояние

  const handleRequestJoin = async (groupId) => {
    if (!user) return;

    try {
      const response = await axios.post(
        `http://localhost:5000/api/RealtorGroups/${groupId}/request-join`,
        {},
        {
          headers: { Authorization: `Bearer ${user.token}` },
        }
      );

      toast.success('Запрос на вступление отправлен!', { position: 'top-right' });
      const newGroupId = await fetchUserProfile();
      await fetchCurrentGroup(newGroupId);
      await fetchGroups();
    } catch (err) {
      console.error('Error sending join request:', err);
      const errorMessage = err.response?.data?.message || 'Ошибка при отправке запроса.';
      if (errorMessage === 'You are already a member of a group') {
        toast.info('Вы уже состоите в группе. Покиньте текущую группу, чтобы подать запрос в другую.', { position: 'top-right' });
      } else if (errorMessage === 'You already have a pending request for this group') {
        toast.info('У вас уже есть ожидающий запрос для этой группы.', { position: 'top-right' });
      } else if (errorMessage === 'Invalid user ID in token.') {
        toast.error('Ошибка авторизации. Пожалуйста, войдите снова.', { position: 'top-right' });
        logout();
      } else {
        toast.error(errorMessage, { position: 'top-right' });
      }
    }
  };

  const handleLeaveGroup = async () => {
    if (!user) return;

    try {
      await axios.post(
        `http://localhost:5000/api/RealtorGroups/leave-group`,
        {},
        {
          headers: { Authorization: `Bearer ${user.token}` },
        }
      );

      toast.success('Вы успешно покинули группу!', { position: 'top-right' });
      setGroupId(null); // Сбрасываем локальное состояние
      setCurrentGroup(null); // Сбрасываем текущую группу
      await fetchGroups(); // Обновляем список групп
    } catch (err) {
      console.error('Error leaving group:', err);
      const errorMessage = err.response?.data?.message || 'Ошибка при выходе из группы.';
      if (errorMessage === 'Invalid user ID in token.') {
        toast.error('Ошибка авторизации. Пожалуйста, войдите снова.', { position: 'top-right' });
        logout();
      } else {
        toast.error(errorMessage, { position: 'top-right' });
      }
    }
  };

  if (!user || user?.role !== 'Realtor') {
    return (
      <Container className="my-5">
        <Alert variant="danger">Эта страница доступна только для риэлторов.</Alert>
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
          {groupId && (
            <Link to="/realtor/group-apartments">
              <Button
                variant="outline-primary"
                className="me-2"
                style={{ borderRadius: '20px', padding: '8px 16px', fontSize: '1rem' }}
              >
                <FaBuilding className="me-1" /> Квартиры группы
              </Button>
            </Link>
          )}
          <Link to="/my-clients">
            <Button
              variant="outline-primary"
              className="me-2"
              style={{ borderRadius: '20px', padding: '8px 16px', fontSize: '1rem' }}
            >
              <FaUsers className="me-1" /> Мои клиенты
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

      {groupId && currentGroup ? (
        <Alert variant="info">
          Вы уже состоите в группе <strong>{currentGroup.name}</strong>. Отправка новых запросов невозможна.
        </Alert>
      ) : null}

      {groups.length > 0 ? (
        <Table striped bordered hover responsive>
          <thead>
            <tr>
              <th>#</th>
              <th>Название группы</th>
              <th>Действия</th>
            </tr>
          </thead>
          <tbody>
            {groups.map((group, index) => (
              <tr key={group.id}>
                <td>{index + 1}</td>
                <td>{group.name}</td>
                <td>
                  {groupId && groupId === group.id ? (
                    <>
                      <span className="text-success me-2">Вы состоите в этой группе</span>
                      <Link to="/realtor/group-apartments">
                        <Button
                          variant="outline-success"
                          size="sm"
                          style={{ borderRadius: '15px', padding: '5px 10px' }}
                          className="me-2"
                        >
                          <FaBuilding className="me-1" /> Квартиры группы
                        </Button>
                      </Link>
                      <Button
                        variant="outline-danger"
                        size="sm"
                        onClick={handleLeaveGroup}
                        style={{ borderRadius: '15px', padding: '5px 10px' }}
                      >
                        <FaSignOutAlt className="me-1" /> Покинуть группу
                      </Button>
                    </>
                  ) : (
                    <Button
                      variant="outline-primary"
                      size="sm"
                      onClick={() => handleRequestJoin(group.id)}
                      style={{ borderRadius: '15px', padding: '5px 10px' }}
                      disabled={!!groupId} // Отключаем кнопку, если риэлтор уже в группе
                    >
                      <FaPaperPlane className="me-1" /> Отправить запрос
                    </Button>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </Table>
      ) : (
        <p>Групп пока нет.</p>
      )}
    </Container>
  );
};

export default RealtorGroups;