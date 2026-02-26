import React, { useState, useEffect, useContext } from 'react';
import { Container, Row, Col, Card, Button, Alert } from 'react-bootstrap';
import { AuthContext } from '../context/AuthContext';
import { FaHeart, FaRegHeart } from 'react-icons/fa';
import { toast } from 'react-toastify';
import { Link } from 'react-router-dom';
import axios from 'axios';
import { useNavigate } from 'react-router-dom';
import Login from './Login';

// ✅ добавили
import { getViewedApartmentIds } from '../services/api';

const Apartments = ({ refresh, filteredApartments }) => {
  const { user } = useContext(AuthContext);
  const [apartments, setApartments] = useState([]);
  const [error, setError] = useState(null);
  const [loading, setLoading] = useState(true);
  const [favorites, setFavorites] = useState({});
  const [showLoginModal, setShowLoginModal] = useState(false);

  // ✅ НОВОЕ: просмотренные id
  const [viewedIds, setViewedIds] = useState([]);

  const navigate = useNavigate();

  useEffect(() => {
    const fetchApartments = async () => {
      try {
        let fetchedApartments;
        if (filteredApartments) {
          fetchedApartments = filteredApartments.$values || filteredApartments;
        } else {
          const response = await axios.get('http://localhost:5000/api/apartments');
          console.log('API Response:', response.data);
          if (response.data && response.data.$values) {
            fetchedApartments = response.data.$values;
          } else if (Array.isArray(response.data)) {
            fetchedApartments = response.data;
          } else {
            throw new Error('Unexpected API response format');
          }
        }

        const availableApartments = fetchedApartments.filter(
          (apartment) => apartment.statusId === 1 && (apartment.realtorId !== null || apartment.clientId !== null)
        );
        setApartments(availableApartments);
      } catch (err) {
        console.error('Error fetching apartments:', err);
        setError('Не удалось загрузить данные о квартирах.');
      } finally {
        setLoading(false);
      }
    };

    fetchApartments();
  }, [refresh, filteredApartments]);

  // ✅ НОВОЕ: подгружаем просмотренные квартиры (только клиент)
  useEffect(() => {
    if (user && user.role === 'Client') {
      getViewedApartmentIds()
        .then((res) => {
          // ожидаем массив id
          setViewedIds(Array.isArray(res.data) ? res.data : []);
        })
        .catch(() => setViewedIds([]));
    } else {
      setViewedIds([]);
    }
  }, [user]);

  useEffect(() => {
    const checkFavorites = async () => {
      if (user && user.role === 'Client') {
        const favoritesStatus = {};
        for (const apartment of apartments) {
          try {
            const response = await axios.get(
              `http://localhost:5000/api/Clients/${user.id}/Favorites/${apartment.id}/is-favorite`,
              {
                headers: {
                  Authorization: `Bearer ${user.token}`,
                },
              }
            );
            favoritesStatus[apartment.id] = response.data;
          } catch (err) {
            console.error(`Error checking favorite status for apartment ${apartment.id}:`, err);
          }
        }
        setFavorites(favoritesStatus);
      }
    };

    if (apartments.length > 0) {
      checkFavorites();
    }
  }, [apartments, user]);

  const toggleFavorite = async (apartmentId) => {
    if (!user || user.role !== 'Client') {
      setShowLoginModal(true);
      toast.error('Пожалуйста, войдите как клиент, чтобы добавить квартиру в избранное.', {
        position: "top-right",
      });
      return;
    }

    const isFavorite = favorites[apartmentId];
    try {
      if (isFavorite) {
        await axios.delete(
          `http://localhost:5000/api/Clients/${user.id}/Favorites/${apartmentId}`,
          {
            headers: {
              Authorization: `Bearer ${user.token}`,
            },
          }
        );
        setFavorites((prev) => ({ ...prev, [apartmentId]: false }));
        toast.success('Квартира удалена из избранного!', {
          position: "top-right",
        });
      } else {
        await axios.post(
          `http://localhost:5000/api/Clients/${user.id}/Favorites/${apartmentId}`,
          {},
          {
            headers: {
              Authorization: `Bearer ${user.token}`,
            },
          }
        );
        setFavorites((prev) => ({ ...prev, [apartmentId]: true }));
        toast.success('Квартира добавлена в избранное!', {
          position: "top-right",
        });
      }
    } catch (err) {
      console.error('Error toggling favorite:', err);
      toast.error('Ошибка при изменении статуса избранного', {
        position: "top-right",
      });
    }
  };

  if (loading) {
    return (
      <Container className="my-5">
        <p>Загрузка данных...</p>
      </Container>
    );
  }

  return (
    <Container className="my-5">
      {error && <Alert variant="danger">{error}</Alert>}
      <Row>
        {apartments.length > 0 ? (
          apartments.map((apartment) => {
            const isViewed = viewedIds.includes(apartment.id);

            return (
              <Col key={apartment.id} xs={12} sm={6} md={4} lg={3} className="mb-4">
                <Link to={`/apartments/${apartment.id}`} style={{ textDecoration: 'none' }}>
                  <Card
                    style={{ height: '100%' }}
                    className={`apartments-card ${isViewed ? 'viewed' : ''}`}
                  >
                    <Card.Img
                      variant="top"
                      src={
                        apartment.photoUrl
                          ? `http://localhost:5000${apartment.photoUrl}`
                          : 'https://via.placeholder.com/300x200'
                      }
                      alt={apartment.address}
                      style={{ height: '200px', objectFit: 'cover' }}
                      className={isViewed ? 'viewed-img' : ''}
                    />
                    <Card.Body>
                      <Card.Text>
                        <strong>
                          {apartment.rooms} x{' '}
                          {apartment.rooms > 1 ? 'комнатная' : 'комнатная'} квартира
                        </strong>
                        <br />
                        Площадь: {apartment.area} м²
                        <br />
                        Цена: {apartment.price} ₽
                        <br />
                        Адрес: {apartment.address}
                      </Card.Text>

                      {(!user || user.role === 'Client') && (
                        <Button
                          variant="link"
                          onClick={(e) => {
                            e.preventDefault();
                            toggleFavorite(apartment.id);
                          }}
                          className="p-0 favorite-button"
                          title={favorites[apartment.id] ? 'Удалить из избранного' : 'Добавить в избранное'}
                        >
                          {favorites[apartment.id] ? (
                            <FaHeart size={24} className="favorite-icon favorite-icon-filled" />
                          ) : (
                            <FaRegHeart size={24} className="favorite-icon favorite-icon-empty" />
                          )}
                        </Button>
                      )}
                    </Card.Body>
                  </Card>
                </Link>
              </Col>
            );
          })
        ) : (
          <p>Нет доступных квартир.</p>
        )}
      </Row>

      <style jsx>{`
        .apartments-card {
          overflow: visible !important;
          transition: transform 0.2s ease;
        }
        .apartments-card:hover {
          transform: scale(1.05);
          box-shadow: 0 4px 8px rgba(0, 0, 0, 0.2);
        }

        /* ✅ Просмотренные */
        .apartments-card.viewed {
          opacity: 0.7;
        }
        .viewed-img {
          filter: grayscale(35%);
        }

        .favorite-button {
          position: relative;
          transition: transform 0.2s ease;
          background: none !important;
          border: none !important;
        }
        .favorite-button:hover {
          transform: scale(1.2);
          background: none !important;
        }
        .favorite-icon {
          transition: all 0.3s ease;
        }
        .favorite-icon-empty {
          fill: none !important;
          stroke: #bdc3c7 !important;
          stroke-width: 30 !important;
        }
        .favorite-button .favorite-icon.favorite-icon-filled {
          fill: #e74c3c !important;
          stroke: none !important;
        }
        .favorite-button .favorite-icon.favorite-icon-filled {
          animation: fillHeart 0.3s ease forwards;
        }
        .favorite-button .favorite-icon.favorite-icon-empty {
          animation: emptyHeart 0.3s ease forwards;
        }
        @keyframes fillHeart {
          0% {
            fill: none;
            stroke: #bdc3c7;
            stroke-width: 30;
          }
          100% {
            fill: #e74c3c;
            stroke: none;
          }
        }
        @keyframes emptyHeart {
          0% {
            fill: #e74c3c;
            stroke: none;
          }
          100% {
            fill: none;
            stroke: #bdc3c7;
            stroke-width: 30;
          }
        }
        .favorite-button::after {
          content: attr(title);
          position: absolute;
          bottom: calc(100% + 10px);
          left: 50%;
          transform: translateX(-50%);
          background-color: #333;
          color: white;
          padding: 5px 10px;
          border-radius: 5px;
          font-size: 12px;
          white-space: nowrap;
          opacity: 0;
          visibility: hidden;
          transition: opacity 0.2s ease, visibility 0.2s ease;
          z-index: 10;
        }
        .favorite-button:hover::after {
          opacity: 1;
          visibility: visible;
        }
      `}</style>

      {showLoginModal && (
        <Login
          show={showLoginModal}
          onHide={() => setShowLoginModal(false)}
          welcomeMessage="Пожалуйста, войдите в систему, чтобы добавить квартиры в избранное."
          handleClose={() => setShowLoginModal(false)}
          navigate={navigate}
        />
      )}
    </Container>
  );
};

export default Apartments;