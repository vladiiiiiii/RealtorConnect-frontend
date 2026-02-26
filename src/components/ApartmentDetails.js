import React, { useState, useEffect, useContext } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { Container, Row, Col, Button, Alert } from 'react-bootstrap';
import { AuthContext } from '../context/AuthContext';
import { useChat } from '../context/ChatContext.js';
import { FaHeart, FaRegHeart, FaArrowLeft } from 'react-icons/fa';
import { toast } from 'react-toastify';
import axios from 'axios';

// ✅ добавили
import { addApartmentView } from '../services/api';

const ApartmentDetails = () => {
  const { id } = useParams();
  const { user } = useContext(AuthContext);
  const { toggleChat, setSelectedChat } = useChat();
  const navigate = useNavigate();

  const [apartment, setApartment] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [isFavorite, setIsFavorite] = useState(false);

  useEffect(() => {
    const fetchApartment = async () => {
      try {
        const response = await axios.get(`http://localhost:5000/api/apartments/${id}`);
        if (response.data) {
          setApartment(response.data);
        } else {
          throw new Error('Apartment not found');
        }
      } catch (err) {
        console.error('Error fetching apartment:', err);
        setError('Не удалось загрузить данные о квартире.');
      } finally {
        setLoading(false);
      }
    };

    fetchApartment();
  }, [id]);

  // ✅ НОВОЕ: записываем просмотр
  useEffect(() => {
    // Записываем только если вошел клиент
    if (user && user.role === 'Client') {
      addApartmentView(id).catch((err) => {
        // не мешаем пользователю — просто молча игнорим
        console.log('View history error (ignored):', err?.response?.data || err.message);
      });
    }
  }, [id, user]);

  useEffect(() => {
    const checkFavorite = async () => {
      if (user && user.role === 'Client') {
        try {
          const response = await axios.get(
            `http://localhost:5000/api/Clients/${user.id}/Favorites/${id}/is-favorite`,
            {
              headers: {
                Authorization: `Bearer ${user.token}`,
              },
            }
          );
          setIsFavorite(response.data);
        } catch (err) {
          console.error('Error checking favorite status:', err);
        }
      }
    };

    if (user && user.role === 'Client') {
      checkFavorite();
    }
  }, [id, user]);

  const handleContact = () => {
    if (!user) {
      toast.error('Пожалуйста, авторизуйтесь, чтобы связаться.', {
        position: 'top-right',
      });
      return;
    }

    if (user.role === 'Realtor' && user.id === apartment.realtorId) {
      toast.info('Вы не можете отправить сообщение самому себе.', {
        position: 'top-right',
      });
      return;
    }
    if (user.role === 'Client' && user.id === apartment.clientId) {
      toast.info('Вы не можете отправить сообщение самому себе.', {
        position: 'top-right',
      });
      return;
    }

    const receiverId = apartment.realtorId || apartment.clientId;
    const receiverName = `${apartment.realtor?.firstName || apartment.client?.firstName || 'Неизвестный'} ${apartment.realtor?.lastName || apartment.client?.lastName || ''}`.trim();
    const receiverType = 'Realtor' || 'Client';

    if (!receiverId || !receiverName || !receiverType) {
      toast.error('Некорректные данные для создания чата.', {
        position: 'top-right',
      });
      return;
    }

    setSelectedChat({
      receiverId,
      receiverName,
      receiverType,
    });

    toggleChat();
  };

  const toggleFavorite = async () => {
    if (!user || user.role !== 'Client') {
      toast.error('Пожалуйста, войдите как клиент, чтобы добавить квартиру в избранное.', {
        position: 'top-right',
      });
      return;
    }

    try {
      if (isFavorite) {
        await axios.delete(
          `http://localhost:5000/api/Clients/${user.id}/Favorites/${id}`,
          {
            headers: {
              Authorization: `Bearer ${user.token}`,
            },
          }
        );
        setIsFavorite(false);
        toast.success('Квартира удалена из избранного!', {
          position: 'top-right',
        });
      } else {
        await axios.post(
          `http://localhost:5000/api/Clients/${user.id}/Favorites/${id}`,
          {},
          {
            headers: {
              Authorization: `Bearer ${user.token}`,
            },
          }
        );
        setIsFavorite(true);
        toast.success('Квартира добавлена в избранное!', {
          position: 'top-right',
        });
      }
    } catch (err) {
      console.error('Error toggling favorite:', err);
      toast.error('Ошибка при изменении статуса избранного', {
        position: 'top-right',
      });
    }
  };

  if (loading) {
    return (
      <Container className="my-5 text-center">
        <p className="text-muted">Загрузка...</p>
      </Container>
    );
  }

  if (error || !apartment) {
    return (
      <Container className="my-5">
        <Alert variant="danger">{error || 'Квартира не найдена.'}</Alert>
      </Container>
    );
  }

  return (
    <Container className="my-5">
      <Button
        variant="link"
        onClick={() => navigate(-1)}
        className="mb-4 text-muted p-0"
        style={{ textDecoration: 'none', fontSize: '1rem' }}
      >
        <FaArrowLeft className="me-2" /> Назад
      </Button>

      <Row className="mb-4">
        <Col md={6}>
          <img
            src={
              apartment.photoUrl
                ? `http://localhost:5000${apartment.photoUrl}`
                : 'https://via.placeholder.com/600x400?text=Нет+фото'
            }
            alt={apartment.address}
            className="apartment-image"
          />
        </Col>
        <Col md={6} className="d-flex flex-column justify-content-between">
          <div>
            <h1 className="apartment-title">
              {apartment.rooms}-комнатная квартира
            </h1>
            <h2 className="apartment-price">{apartment.price.toLocaleString()} ₽</h2>
            <p className="apartment-address">{apartment.address}</p>

            <div className="apartment-specs">
              <div className="spec-item">
                <span className="spec-label">Площадь:</span>
                <span>{apartment.area} м²</span>
              </div>
              <div className="spec-item">
                <span className="spec-label">Этаж:</span>
                <span>{apartment.floor}</span>
              </div>
              <div className="spec-item">
                <span className="spec-label">Тип жилья:</span>
                <span>{apartment.housingType}</span>
              </div>
              <div className="spec-item">
                <span className="spec-label">Статус:</span>
                <span>{apartment.status?.name || 'Схожие'}</span>
              </div>
            </div>
          </div>

          <div className="action-buttons">
            <Button
              className="contact-button"
              onClick={handleContact}
            >
              Связаться
            </Button>
            {user && user.role === 'Client' && (
              <Button
                className={`favorite-button ${isFavorite ? 'favorite-active' : ''}`}
                onClick={toggleFavorite}
              >
                {isFavorite ? (
                  <>
                    <FaHeart className="me-2" /> В избранном
                  </>
                ) : (
                  <>
                    <FaRegHeart className="me-2" /> В избранное
                  </>
                )}
              </Button>
            )}
          </div>
        </Col>
      </Row>

      <div className="apartment-description">
        <h3 className="section-title">Описание</h3>
        <p>
          {apartment.description ||
            'В квартире сделан качественный евроремонт, поэтому можно сразу заезжать и жить без дополнительных вложений. Пространная планировка студии позволяет обустроить пространство по своему вкусу.'}
        </p>
      </div>

      <div className="realtor-info">
        <h3 className="section-title">Контактное лицо</h3>
        {apartment.realtor ? (
          <p>
            Имя: {apartment.realtor.firstName} {apartment.realtor.lastName} <br />
            Телефон: {apartment.realtor.phone || 'Не указан'}
          </p>
        ) : null}
        {apartment.client ? (
          <p>
            Имя: {apartment.client.firstName} {apartment.client.lastName} <br />
            Телефон: {apartment.client.phone || 'Не указан'}
          </p>
        ) : null}
        {!apartment.realtor && !apartment.client && (
          <p>Контактное лицо не указано.</p>
        )}
      </div>

      <style jsx>{`
        .realtor-info {
          margin-top: 2rem;
          padding: 1.5rem;
          background-color: #f7fafc;
          border-radius: 12px;
        }
      `}</style>

      <style jsx>{`
        .apartment-image {
          width: 100%;
          max-height: 400px;
          object-fit: cover;
          border-radius: 12px;
          box-shadow: 0 4px 12px rgba(0, 0, 0, 0.1);
          transition: transform 0.3s ease;
        }

        .apartment-image:hover {
          transform: scale(1.02);
        }

        .apartment-title {
          font-size: 1.75rem;
          font-weight: 600;
          color: #2d3748;
          margin-bottom: 0.5rem;
        }

        .apartment-price {
          font-size: 1.5rem;
          font-weight: 700;
          color: #1a73e8;
          margin-bottom: 1rem;
        }

        .apartment-address {
          font-size: 1.1rem;
          color: #4a5568;
          margin-bottom: 1.5rem;
        }

        .apartment-specs {
          display: grid;
          grid-template-columns: repeat(auto-fit, minmax(150px, 1fr));
          gap: 1rem;
          margin-bottom: 2rem;
        }

        .spec-item {
          background-color: #f7fafc;
          padding: 0.75rem;
          border-radius: 8px;
          font-size: 0.95rem;
          color: #2d3748;
        }

        .spec-label {
          font-weight: 500;
          color: #718096;
          display: block;
          margin-bottom: 0.25rem;
        }

        .action-buttons {
          display: flex;
          gap: 1rem;
          flex-wrap: wrap;
        }

        .contact-button {
          background-color: rgb(55, 60, 68);
          border: none;
          padding: 0.75rem 1.5rem;
          font-size: 1rem;
          font-weight: 500;
          border-radius: 8px;
          transition: background-color 0.3s ease, transform 0.2s ease;
        }

        .contact-button:hover {
          background-color: rgb(9, 10, 11);
          transform: translateY(-2px);
        }

        .favorite-button {
          background-color: transparent;
          border: 1px solid #e2e8f0;
          padding: 0.75rem 1.5rem;
          font-size: 1rem;
          font-weight: 500;
          border-radius: 8px;
          color: #4a5568;
          display: flex;
          align-items: center;
          transition: all 0.3s ease;
        }

        .favorite-button:hover {
          background-color: rgb(221, 38, 38);
          border-color: #cbd5e0;
          transform: translateY(-2px);
        }

        .favorite-active {
          color: #e53e3e;
          border-color: #feb2b2;
          background-color: #fff5f5;
        }

        .favorite-active:hover {
          background-color: #fed7d7;
        }

        .apartment-description {
          background-color: #ffffff;
          padding: 1.5rem;
          border-radius: 12px;
          box-shadow: 0 2px 8px rgba(0, 0, 0, 0.05);
        }

        .section-title {
          font-size: 1.25rem;
          font-weight: 600;
          color: #2d3748;
          margin-bottom: 1rem;
        }

        .apartment-description p {
          font-size: 1rem;
          color: #4a5568;
          line-height: 1.6;
        }

        @media (max-width: 768px) {
          .apartment-title {
            font-size: 1.5rem;
          }

          .apartment-price {
            font-size: 1.25rem;
          }

          .apartment-address {
            font-size: 1rem;
          }

          .apartment-specs {
            grid-template-columns: 1fr;
          }

          .action-buttons {
            flex-direction: column;
            gap: 0.75rem;
          }

          .contact-button,
          .favorite-button {
            width: 100%;
            text-align: center;
          }
        }
      `}</style>
    </Container>
  );
};

export default ApartmentDetails;