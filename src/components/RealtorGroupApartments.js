import React, { useState, useEffect, useContext } from 'react';
import { Container, Alert, Card, Row, Col } from 'react-bootstrap';
import { AuthContext } from '../context/AuthContext';
import { Link } from 'react-router-dom';
import { toast } from 'react-toastify';
import axios from 'axios';
import { FaHome, FaUsers, FaArrowRight } from 'react-icons/fa';

const RealtorGroupApartments = () => {
  const { user, logout } = useContext(AuthContext);
  const [apartments, setApartments] = useState([]);
  const [groupName, setGroupName] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const fetchGroupApartments = async () => {
    if (!user || user.role !== 'Realtor') {
      setError('Доступно только для риэлторов.');
      setLoading(false);
      return;
    }

    if (!user.groupId) {
      setError('Вы не состоите в группе.');
      setLoading(false);
      return;
    }

    try {
      const apartmentsResponse = await axios.get(
        `http://localhost:5000/api/RealtorGroups/${user.groupId}/apartments`,
        {
          headers: { Authorization: `Bearer ${user.token}` },
        }
      );
      setApartments(apartmentsResponse.data || []);

      const groupsResponse = await axios.get('http://localhost:5000/api/RealtorGroups', {
        headers: { Authorization: `Bearer ${user.token}` },
      });
      const group = groupsResponse.data.find(g => g.id === user.groupId);
      setGroupName(group ? group.name : 'Неизвестная группа');

      setError(null);
    } catch (err) {
      console.error('Error fetching group apartments:', err);
      if (err.response?.status === 401) {
        toast.error('Сессия истекла. Пожалуйста, войдите снова.', { position: 'top-right' });
        logout();
        setError('Сессия истекла. Пожалуйста, войдите снова.');
      } else {
        setError(err.response?.data?.message || 'Не удалось загрузить квартиры группы.');
      }
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchGroupApartments();
  }, [user]);

  if (!user || user.role !== 'Realtor') {
    return (
      <Container className="my-5">
        <Alert variant="danger">Эта страница доступна только для риэлторов.</Alert>
      </Container>
    );
  }

  if (!user.groupId) {
    return (
      <Container className="my-5">
        <Alert variant="danger">Вы не состоите в группе. Присоединитесь к группе, чтобы увидеть квартиры.</Alert>
      </Container>
    );
  }

  if (loading) {
    return (
      <Container className="my-5 text-center">
        <div className="spinner"></div>
        <p className="text-muted">Загрузка...</p>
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
      <div className="header-section mb-5">
        <h1 className="page-title">
          Квартиры группы: <span className="group-name">{groupName}</span>
        </h1>
        <div className="action-buttons">
          <Link to="/realtor/groups">
            <button className="action-button groups-button">
              <FaUsers className="button-icon" />
              <span className="button-text">Группы</span>
              <FaArrowRight className="hover-icon" />
            </button>
          </Link>
          <Link to="/my-clients">
            <button className="action-button clients-button">
              <FaUsers className="button-icon" />
              <span className="button-text">Мои клиенты</span>
              <FaArrowRight className="hover-icon" />
            </button>
          </Link>
          <Link to="/">
            <button className="action-button home-button">
              <FaHome className="button-icon" />
              <span className="button-text">На главную</span>
              <FaArrowRight className="hover-icon" />
            </button>
          </Link>
        </div>
      </div>

      {apartments.length > 0 ? (
        <Row>
          {apartments.map((apartment) => (
            <Col md={4} sm={6} xs={12} key={apartment.id} className="mb-4">
              <Card className="apartment-card">
                {apartment.photoUrl ? (
                  <Card.Img
                    variant="top"
                    src={apartment.photoUrl
                        ? `http://localhost:5000${apartment.photoUrl}`
                        : 'https://via.placeholder.com/600x400?text=Нет+фото'}
                    alt="Apartment"
                    className="apartment-image"
                  />
                ) : (
                  <div className="no-image-placeholder">
                    <span>Нет фото</span>
                  </div>
                )}
                <Card.Body>
                  <Card.Title className="apartment-title">{apartment.address}</Card.Title>
                  <Card.Text className="apartment-details">
                    <div>Комнат: {apartment.rooms}</div>
                    <div>Площадь: {apartment.area} м²</div>
                    <div>Цена: {apartment.price.toLocaleString()} ₽</div>
                    <div>Статус: {apartment.status?.name || 'Неизвестно'}</div>
                    <div>
                      Риэлтор: {apartment.realtor ? `${apartment.realtor.firstName} ${apartment.realtor.lastName}` : '-'}
                    </div>
                    {apartment.description && (
                      <div className="apartment-description">{apartment.description}</div>
                    )}
                  </Card.Text>
                </Card.Body>
              </Card>
            </Col>
          ))}
        </Row>
      ) : (
        <div className="empty-state">
          <p>В вашей группе пока нет квартир.</p>
        </div>
      )}

      <style jsx>{`
        .header-section {
          display: flex;
          justify-content: space-between;
          align-items: center;
          flex-wrap: wrap;
          gap: 1rem;
        }

        .page-title {
          font-size: 1.75rem;
          font-weight: 600;
          color: #2d3748;
        }

        .group-name {
          color: #1a73e8;
          font-weight: 500;
        }

        .action-buttons {
          display: flex;
          gap: 1rem;
          flex-wrap: wrap;
        }

        .action-button {
          position: relative;
          display: flex;
          align-items: center;
          padding: 0.75rem 1.5rem;
          border: none;
          border-radius: 12px;
          font-size: 0.95rem;
          font-weight: 500;
          transition: all 0.3s ease;
          overflow: hidden;
          cursor: pointer;
        }

        .groups-button {
          background: linear-gradient(135deg, #6b7280, #4b5563);
          color: #ffffff;
        }

        .clients-button {
          background: linear-gradient(135deg, #3b82f6, #2563eb);
          color: #ffffff;
        }

        .home-button {
          background: linear-gradient(135deg, #e2e8f0, #cbd5e0);
          color: #4a5568;
        }

        .button-icon {
          margin-right: 0.5rem;
          transition: transform 0.3s ease;
        }

        .button-text {
          transition: opacity 0.3s ease;
        }

        .hover-icon {
          position: absolute;
          right: 1rem;
          opacity: 0;
          transform: translateX(-10px);
          transition: all 0.3s ease;
        }

        .action-button:hover .button-icon {
          transform: rotate(360deg);
        }

        .action-button:hover .button-text {
          opacity: 0;
        }

        .action-button:hover .hover-icon {
          opacity: 1;
          transform: translateX(0);
        }

        .action-button::before {
          content: '';
          position: absolute;
          top: 0;
          left: 0;
          width: 100%;
          height: 100%;
          background: rgba(255, 255, 255, 0.1);
          opacity: 0;
          transition: opacity 0.3s ease;
        }

        .action-button:hover::before {
          opacity: 1;
        }

        .empty-state {
          text-align: center;
          padding: 3rem 0;
          background-color: #f7fafc;
          border-radius: 12px;
        }

        .empty-state p {
          font-size: 1.1rem;
          color: #718096;
        }

        .apartment-card {
          border-radius: 10px;
          box-shadow: 0 4px 8px rgba(0, 0, 0, 0.1);
          border: none;
          transition: transform 0.2s ease, box-shadow 0.3s ease;
        }

        .apartment-card:hover {
          transform: translateY(-5px);
          box-shadow: 0 6px 16px rgba(0, 0, 0, 0.15);
        }

        .apartment-image {
          height: 200px;
          object-fit: cover;
          border-radius: 10px 10px 0 0;
        }

        .no-image-placeholder {
          height: 200px;
          background-color: #e9ecef;
          display: flex;
          align-items: center;
          justify-content: center;
          border-radius: 10px 10px 0 0;
        }

        .no-image-placeholder span {
          color: #666;
          font-size: 1rem;
        }

        .apartment-title {
          font-size: 1.25rem;
          font-weight: 600;
          color: #2d3748;
          margin-bottom: 0.75rem;
        }

        .apartment-details {
          color: #4a5568;
          font-size: 0.95rem;
        }

        .apartment-details div {
          margin-bottom: 0.25rem;
        }

        .apartment-description {
          margin-top: 0.75rem;
          font-style: italic;
          color: #718096;
        }

        .spinner {
          width: 2rem;
          height: 2rem;
          border: 3px solid #e2e8f0;
          border-top: 3px solid #1a73e8;
          border-radius: 50%;
          animation: spin 1s linear infinite;
          margin: 0 auto 1rem;
        }

        @keyframes spin {
          0% { transform: rotate(0deg); }
          100% { transform: rotate(360deg); }
        }

        @media (max-width: 768px) {
          .page-title {
            font-size: 1.5rem;
          }

          .action-button {
            padding: 0.5rem 1rem;
            font-size: 0.9rem;
          }

          .apartment-image {
            height: 150px;
          }

          .apartment-title {
            font-size: 1.1rem;
          }

          .apartment-details {
            font-size: 0.9rem;
          }
        }
      `}</style>
    </Container>
  );
};

export default RealtorGroupApartments;