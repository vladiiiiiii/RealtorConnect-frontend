import React, { useState, useEffect, useContext } from 'react';
import { Container, Row, Col, Card, Button, Modal, Form, Alert, Nav } from 'react-bootstrap';
import { Link } from 'react-router-dom';
import axios from 'axios';
import { AuthContext } from '../context/AuthContext';

const MyApartments = () => {
  const { user } = useContext(AuthContext);
  const [apartments, setApartments] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const [showEditModal, setShowEditModal] = useState(false);
  const [editError, setEditError] = useState(null);
  const [selectedApartment, setSelectedApartment] = useState(null);
  const [editFormData, setEditFormData] = useState({
    address: '',
    rooms: '',
    area: '',
    price: '',
    description: '',
    statusId: '',
    floor: '',
    housingType: '',
  });
  const [photo, setPhoto] = useState(null);

  const [statuses, setStatuses] = useState([]);
  const [statusError, setStatusError] = useState(null);

  const [showAddModal, setShowAddModal] = useState(false);
  const [addFormData, setAddFormData] = useState({
    address: '',
    rooms: '',
    area: '',
    price: '',
    description: '',
    statusId: '1',
    floor: '',
    housingType: 'Новостройка',
  });
  const [addError, setAddError] = useState(null);
  const [addPhoto, setAddPhoto] = useState(null);

  const [showFilterModal, setShowFilterModal] = useState(false);
  const [filterFormData, setFilterFormData] = useState({
    minPrice: '',
    maxPrice: '',
    address: '',
    area: '',
    rooms: '',
    floor: '',
    housingType: '',
  });
  const [filterError, setFilterError] = useState(null);
  const [filteredApartments, setFilteredApartments] = useState(null);

  const [showDeleteModal, setShowDeleteModal] = useState(false);
  const [apartmentToDelete, setApartmentToDelete] = useState(null);
  const [deleteError, setDeleteError] = useState(null);

  const housingTypes = ['Новостройка', 'Вторичное', 'Нежилое_помещение'];

  useEffect(() => {
    const fetchMyApartments = async () => {
      try {
        const response = await axios.get('http://localhost:5000/api/apartments/my-apartments', {
          headers: {
            Authorization: `Bearer ${localStorage.getItem('token')}`,
          },
        });
        console.log('My apartments response:', response.data);

        if (response.data && response.data.$values) {
          setApartments(response.data.$values);
        } else if (Array.isArray(response.data)) {
          setApartments(response.data);
        } else {
          throw new Error('Unexpected API response format');
        }
      } catch (err) {
        console.error('Error fetching my apartments:', err);
        setError('Не удалось загрузить ваши квартиры.');
      } finally {
        setLoading(false);
      }
    };

    const fetchStatuses = async () => {
      try {
        const response = await axios.get('http://localhost:5000/api/apartments/statuses');
        console.log('Statuses response:', response.data);
        const statusesData = response.data.$values || response.data;
        if (Array.isArray(statusesData) && statusesData.length > 0) {
          setStatuses(statusesData);
        } else {
          throw new Error('Statuses data is not an array or is empty');
        }
      } catch (err) {
        console.error('Error fetching statuses:', err);
        setStatusError('Не удалось загрузить статусы. Попробуйте позже.');
        setStatuses([]);
      }
    };

    fetchMyApartments();
    fetchStatuses();
  }, []);

  const handleFilterInputChange = (e) => {
    const { name, value } = e.target;
    setFilterFormData({ ...filterFormData, [name]: value });
  };

  const handleFilterSubmit = async (e) => {
    e.preventDefault();
    setFilterError(null);

    if (filterFormData.minPrice && parseFloat(filterFormData.minPrice) <= 0) {
      setFilterError('Минимальная цена должна быть больше 0');
      return;
    }

    if (filterFormData.maxPrice && parseFloat(filterFormData.maxPrice) <= 0) {
      setFilterError('Максимальная цена должна быть больше 0');
      return;
    }

    if (
      filterFormData.minPrice &&
      filterFormData.maxPrice &&
      parseFloat(filterFormData.minPrice) > parseFloat(filterFormData.maxPrice)
    ) {
      setFilterError('Минимальная цена не может быть больше максимальной');
      return;
    }

    if (filterFormData.area && parseFloat(filterFormData.area) < 0) {
      setFilterError('Площадь не может быть меньше 0');
      return;
    }

    if (filterFormData.rooms && parseInt(filterFormData.rooms) < 1) {
      setFilterError('Количество комнат должно быть больше 0');
      return;
    }

    if (filterFormData.floor && parseInt(filterFormData.floor) < 0) {
      setFilterError('Этаж не может быть меньше 0');
      return;
    }

    try {
      const params = new URLSearchParams();
      if (filterFormData.minPrice) params.append('minPrice', parseFloat(filterFormData.minPrice).toString());
      if (filterFormData.maxPrice) params.append('maxPrice', parseFloat(filterFormData.maxPrice).toString());
      if (filterFormData.address) params.append('address', encodeURIComponent(filterFormData.address));
      if (filterFormData.area) params.append('area', parseFloat(filterFormData.area).toString());
      if (filterFormData.rooms) params.append('rooms', parseInt(filterFormData.rooms).toString());
      if (filterFormData.floor) params.append('floor', parseInt(filterFormData.floor).toString());
      if (filterFormData.housingType) params.append('housingType', filterFormData.housingType);

      console.log('Filter request URL:', `http://localhost:5000/api/apartments/filter?${params.toString()}`);

      const response = await axios.get(`http://localhost:5000/api/apartments/filter?${params.toString()}`, {
        headers: {
          Authorization: `Bearer ${localStorage.getItem('token')}`,
        },
      });
      console.log('Filter response:', response.data);

      setFilteredApartments(response.data.$values || response.data);
      handleCloseFilterModal();
    } catch (err) {
      console.error('Error filtering apartments:', err);
      setFilterError(err.response?.data?.message || 'Ошибка при применении фильтров');
    }
  };

  const handleCloseFilterModal = () => {
    setShowFilterModal(false);
    setFilterError(null);
    setFilterFormData({
      minPrice: '',
      maxPrice: '',
      address: '',
      area: '',
      rooms: '',
      floor: '',
      housingType: '',
    });
  };

  const handleResetFilters = () => {
    setFilteredApartments(null);
    handleCloseFilterModal();
  };

  const handleAddInputChange = (e) => {
    const { name, value } = e.target;
    setAddFormData({ ...addFormData, [name]: value });
  };

  const handleAddFileChange = (e) => {
    setAddPhoto(e.target.files[0]);
  };

  const handleAddSubmit = async (e) => {
    e.preventDefault();
    setAddError(null);

    if (!addFormData.address || !addFormData.rooms || !addFormData.area || !addFormData.price || !addFormData.housingType) {
      setAddError('Пожалуйста, заполните все обязательные поля');
      return;
    }

    if (addFormData.rooms < 1) {
      setAddError('Количество комнат должно быть больше 0');
      return;
    }

    if (addFormData.area < 0) {
      setAddError('Площадь не может быть меньше 0');
      return;
    }

    if (parseFloat(addFormData.price) <= 0) {
      setAddError('Цена должна быть больше 0');
      return;
    }

    if (addFormData.floor && parseInt(addFormData.floor) < 0) {
      setAddError('Этаж не может быть меньше 0');
      return;
    }

    try {
      const newApartment = {
        address: addFormData.address,
        rooms: parseInt(addFormData.rooms),
        area: parseFloat(addFormData.area),
        price: parseFloat(addFormData.price),
        description: addFormData.description || null,
        statusId: parseInt(addFormData.statusId) || 1,
        floor: parseInt(addFormData.floor) || 0,
        housingType: addFormData.housingType,
      };

      const response = await axios.post('http://localhost:5000/api/apartments', newApartment, {
        headers: {
          Authorization: `Bearer ${localStorage.getItem('token')}`,
        },
      });

      if (addPhoto) {
        const formDataPhoto = new FormData();
        formDataPhoto.append('file', addPhoto);

        await axios.post(`http://localhost:5000/api/apartments/${response.data.id}/upload-photo`, formDataPhoto, {
          headers: {
            Authorization: `Bearer ${localStorage.getItem('token')}`,
            'Content-Type': 'multipart/form-data',
          },
        });
      }

      const fetchMyApartments = async () => {
        const res = await axios.get('http://localhost:5000/api/apartments/my-apartments', {
          headers: {
            Authorization: `Bearer ${localStorage.getItem('token')}`,
          },
        });
        setApartments(res.data.$values || res.data);
      };
      await fetchMyApartments();

      handleCloseAddModal();
    } catch (err) {
      console.error('Error adding apartment:', err);
      setAddError(err.response?.data?.message || 'Ошибка при добавлении квартиры');
    }
  };

  const handleCloseAddModal = () => {
    setShowAddModal(false);
    setAddError(null);
    setAddFormData({
      address: '',
      rooms: '',
      area: '',
      price: '',
      description: '',
      statusId: '1',
      floor: '',
      housingType: 'Новостройка',
    });
    setAddPhoto(null);
  };

  const handleShowEditModal = (apartment) => {
    setSelectedApartment(apartment);
    setEditFormData({
      address: apartment.address,
      rooms: apartment.rooms,
      area: apartment.area,
      price: apartment.price,
      description: apartment.description || '',
      statusId: apartment.statusId.toString(),
      floor: apartment.floor.toString(),
      housingType: apartment.housingType,
    });
    setShowEditModal(true);
  };

  const handleCloseEditModal = () => {
    setShowEditModal(false);
    setEditError(null);
    setSelectedApartment(null);
    setEditFormData({
      address: '',
      rooms: '',
      area: '',
      price: '',
      description: '',
      statusId: '',
      floor: '',
      housingType: '',
    });
    setPhoto(null);
  };

  const handleEditInputChange = (e) => {
    const { name, value } = e.target;
    setEditFormData({ ...editFormData, [name]: value });
  };

  const handleFileChange = (e) => {
    setPhoto(e.target.files[0]);
  };

  const handleEditSubmit = async (e) => {
    e.preventDefault();
    setEditError(null);

    if (!editFormData.address || !editFormData.rooms || !editFormData.area || !editFormData.price || !editFormData.housingType) {
      setEditError('Пожалуйста, заполните все обязательные поля');
      return;
    }

    if (editFormData.rooms < 1) {
      setEditError('Количество комнат должно быть больше 0');
      return;
    }

    if (editFormData.area < 0) {
      setEditError('Площадь не может быть меньше 0');
      return;
    }

    if (parseFloat(editFormData.price) <= 0) {
      setEditError('Цена должна быть больше 0');
      return;
    }

    if (editFormData.floor && parseInt(editFormData.floor) < 0) {
      setEditError('Этаж не может быть меньше 0');
      return;
    }

    try {
      const updatedApartment = {
        id: selectedApartment.id,
        address: editFormData.address,
        rooms: parseInt(editFormData.rooms),
        area: parseFloat(editFormData.area),
        price: parseFloat(editFormData.price),
        description: editFormData.description || null,
        statusId: parseInt(editFormData.statusId),
        realtorId: selectedApartment.realtorId,
        clientId: selectedApartment.clientId,
        floor: parseInt(editFormData.floor) || 0,
        housingType: editFormData.housingType,
      };

      await axios.put(`http://localhost:5000/api/apartments/${selectedApartment.id}`, updatedApartment, {
        headers: {
          Authorization: `Bearer ${localStorage.getItem('token')}`,
        },
      });

      let newPhotoUrl = selectedApartment.photoUrl;

      if (photo) {
        const formDataPhoto = new FormData();
        formDataPhoto.append('file', photo);

        const photoResponse = await axios.post(
          `http://localhost:5000/api/apartments/${selectedApartment.id}/upload-photo`,
          formDataPhoto,
          {
            headers: {
              Authorization: `Bearer ${localStorage.getItem('token')}`,
              'Content-Type': 'multipart/form-data',
            },
          }
        );

        newPhotoUrl = photoResponse.data.photoUrl;
      }

      const updatedApartments = apartments.map((apt) =>
        apt.id === selectedApartment.id
          ? { ...apt, ...updatedApartment, photoUrl: newPhotoUrl, status: statuses.find(s => s.id === parseInt(editFormData.statusId)) }
          : apt
      );
      setApartments(updatedApartments);

      handleCloseEditModal();
    } catch (err) {
      console.error('Error editing apartment:', err);
      setEditError(err.response?.data?.message || 'Ошибка при редактировании квартиры');
    }
  };

  const handleShowDeleteModal = (apartment) => {
    setApartmentToDelete(apartment);
    setShowDeleteModal(true);
  };

  const handleCloseDeleteModal = () => {
    setShowDeleteModal(false);
    setApartmentToDelete(null);
    setDeleteError(null);
  };

  const handleDeleteSubmit = async () => {
    setDeleteError(null);
    try {
      await axios.delete(`http://localhost:5000/api/apartments/${apartmentToDelete.id}`, {
        headers: {
          Authorization: `Bearer ${localStorage.getItem('token')}`,
        },
      });

      setApartments(apartments.filter((apt) => apt.id !== apartmentToDelete.id));
      handleCloseDeleteModal();
    } catch (err) {
      console.error('Error deleting apartment:', err);
      setDeleteError(err.response?.data?.message || 'Ошибка при удалении квартиры');
    }
  };

  if (!user) {
    return (
      <Container className="my-5">
        <p>Пожалуйста, авторизуйтесь, чтобы просмотреть свои квартиры.</p>
      </Container>
    );
  }

  if (loading) {
    return (
      <Container className="my-5">
        <p>Загрузка данных...</p>
      </Container>
    );
  }

  return (
    <Container className="my-5">
      <Nav className="sub-nav mb-4">
        <Nav.Link as={Link} to="/" className="sub-nav-link">
          Главная
        </Nav.Link>
        <Nav.Link as={Button} onClick={() => setShowAddModal(true)} className="sub-nav-link">
          Добавить квартиру
        </Nav.Link>
        <Nav.Link as={Button} onClick={() => setShowFilterModal(true)} className="sub-nav-link">
          Фильтры
        </Nav.Link>
        <Nav.Link as={Link} to="/profile" className="sub-nav-link">
          Профиль
        </Nav.Link>
      </Nav>

      {error && <Alert variant="danger">{error}</Alert>}
      <h1 className="mb-4" style={{ textAlign: 'center' }}>
        Мои квартиры
      </h1>
      <Row>
  {(filteredApartments || apartments).length > 0 ? (
    (filteredApartments || apartments).map((apartment) => (
      <Col key={apartment.id} xs={12} sm={6} md={4} lg={3} className="mb-4">
        <Link to={`/apartments/${apartment.id}`} className="card-link">
          <Card style={{ height: '100%' }} className="apartments-card">
            <Card.Img
              variant="top"
              src={
                apartment.photoUrl
                  ? `http://localhost:5000${apartment.photoUrl}`
                  : 'https://via.placeholder.com/300x200?text=Нет+фото'
              }
              alt={apartment.address}
              style={{ height: '200px', objectFit: 'cover' }}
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
                Этаж: {apartment.floor}
                <br />
                Тип жилья: {apartment.housingType.replace('_', ' ')}
                <br />
                Цена: {apartment.price} ₽
                <br />
                Адрес: {apartment.address}
                <br />
                Статус: {apartment.status?.name || 'Неизвестно'}
              </Card.Text>
              <div className="d-flex gap-2">
                <Button
                  variant="primary"
                  size="sm"
                  onClick={(e) => {
                    e.preventDefault(); // Предотвращаем переход по ссылке
                    handleShowEditModal(apartment);
                  }}
                >
                  Редактировать
                </Button>
                <Button
                  variant="danger"
                  size="sm"
                  onClick={(e) => {
                    e.preventDefault(); // Предотвращаем переход по ссылке
                    handleShowDeleteModal(apartment);
                  }}
                >
                  Удалить
                </Button>
              </div>
            </Card.Body>
          </Card>
        </Link>
      </Col>
    ))
  ) : (
    <p>У вас пока нет квартир.</p>
  )}
</Row>

      <Modal show={showEditModal} onHide={handleCloseEditModal}>
        <Modal.Header closeButton>
          <Modal.Title>Редактировать квартиру</Modal.Title>
        </Modal.Header>
        <Modal.Body>
          {editError && <Alert variant="danger">{editError}</Alert>}
          {statusError && <Alert variant="danger">{statusError}</Alert>}
          <Form onSubmit={handleEditSubmit}>
            <Form.Group className="mb-3" controlId="formAddress">
              <Form.Label>Адрес *</Form.Label>
              <Form.Control
                type="text"
                name="address"
                value={editFormData.address}
                onChange={handleEditInputChange}
                placeholder="Введите адрес"
                required
              />
            </Form.Group>

            <Form.Group className="mb-3" controlId="formRooms">
              <Form.Label>Количество комнат *</Form.Label>
              <Form.Control
                type="number"
                name="rooms"
                value={editFormData.rooms}
                onChange={handleEditInputChange}
                placeholder="Введите количество комнат"
                min="1"
                required
              />
            </Form.Group>

            <Form.Group className="mb-3" controlId="formArea">
              <Form.Label>Площадь (м²) *</Form.Label>
              <Form.Control
                type="number"
                step="0.1"
                name="area"
                value={editFormData.area}
                onChange={handleEditInputChange}
                placeholder="Введите площадь"
                min="0"
                required
              />
            </Form.Group>

            <Form.Group className="mb-3" controlId="formPrice">
              <Form.Label>Цена (₽) *</Form.Label>
              <Form.Control
                type="number"
                step="0.01"
                name="price"
                value={editFormData.price}
                onChange={handleEditInputChange}
                placeholder="Введите цену"
                min="1"
                required
              />
            </Form.Group>

            <Form.Group className="mb-3" controlId="formFloor">
              <Form.Label>Этаж *</Form.Label>
              <Form.Control
                type="number"
                name="floor"
                value={editFormData.floor}
                onChange={handleEditInputChange}
                placeholder="Введите этаж"
                min="0"
                required
              />
            </Form.Group>

            <Form.Group className="mb-3" controlId="formHousingType">
              <Form.Label>Тип жилья *</Form.Label>
              <Form.Select
                name="housingType"
                value={editFormData.housingType}
                onChange={handleEditInputChange}
                required
              >
                <option value="">Выберите тип жилья</option>
                {housingTypes.map((type) => (
                  <option key={type} value={type}>
                    {type.replace('_', ' ')}
                  </option>
                ))}
              </Form.Select>
            </Form.Group>

            <Form.Group className="mb-3" controlId="formDescription">
              <Form.Label>Описание</Form.Label>
              <Form.Control
                as="textarea"
                rows={3}
                name="description"
                value={editFormData.description}
                onChange={handleEditInputChange}
                placeholder="Введите описание (опционально)"
              />
            </Form.Group>

            <Form.Group className="mb-3" controlId="formStatusId">
              <Form.Label>Статус *</Form.Label>
              <Form.Select
                name="statusId"
                value={editFormData.statusId}
                onChange={handleEditInputChange}
                required
              >
                <option value="">Выберите статус</option>
                {statuses.length > 0 ? (
                  statuses.map((status) => (
                    <option key={status.id} value={status.id}>
                      {status.name}
                    </option>
                  ))
                ) : (
                  <option disabled>Статусы не загружены</option>
                )}
              </Form.Select>
            </Form.Group>

            <Form.Group className="mb-3" controlId="formPhoto">
              <Form.Label>Фотография</Form.Label>
              <Form.Control
                type="file"
                name="photo"
                onChange={handleFileChange}
                accept="image/*"
              />
            </Form.Group>

            <Button variant="primary" type="submit" disabled={statuses.length === 0}>
              Сохранить
            </Button>
          </Form>
        </Modal.Body>
      </Modal>

      <Modal show={showAddModal} onHide={handleCloseAddModal}>
        <Modal.Header closeButton>
          <Modal.Title>Добавить квартиру</Modal.Title>
        </Modal.Header>
        <Modal.Body>
          {addError && <Alert variant="danger">{addError}</Alert>}
          {statusError && <Alert variant="danger">{statusError}</Alert>}
          <Form onSubmit={handleAddSubmit}>
            <Form.Group className="mb-3" controlId="formAddress">
              <Form.Label>Адрес *</Form.Label>
              <Form.Control
                type="text"
                name="address"
                value={addFormData.address}
                onChange={handleAddInputChange}
                placeholder="Введите адрес"
                required
              />
            </Form.Group>

            <Form.Group className="mb-3" controlId="formRooms">
              <Form.Label>Количество комнат *</Form.Label>
              <Form.Control
                type="number"
                name="rooms"
                value={addFormData.rooms}
                onChange={handleAddInputChange}
                placeholder="Введите количество комнат"
                min="1"
                required
              />
            </Form.Group>

            <Form.Group className="mb-3" controlId="formArea">
              <Form.Label>Площадь (м²) *</Form.Label>
              <Form.Control
                type="number"
                step="0.1"
                name="area"
                value={addFormData.area}
                onChange={handleAddInputChange}
                placeholder="Введите площадь"
                min="0"
                required
              />
            </Form.Group>

            <Form.Group className="mb-3" controlId="formPrice">
              <Form.Label>Цена (₽) *</Form.Label>
              <Form.Control
                type="number"
                step="0.01"
                name="price"
                value={addFormData.price}
                onChange={handleAddInputChange}
                placeholder="Введите цену"
                min="1"
                required
              />
            </Form.Group>

            <Form.Group className="mb-3" controlId="formFloor">
              <Form.Label>Этаж *</Form.Label>
              <Form.Control
                type="number"
                name="floor"
                value={addFormData.floor}
                onChange={handleAddInputChange}
                placeholder="Введите этаж"
                min="0"
                required
              />
            </Form.Group>

            <Form.Group className="mb-3" controlId="formHousingType">
              <Form.Label>Тип жилья *</Form.Label>
              <Form.Select
                name="housingType"
                value={addFormData.housingType}
                onChange={handleAddInputChange}
                required
              >
                <option value="">Выберите тип жилья</option>
                {housingTypes.map((type) => (
                  <option key={type} value={type}>
                    {type.replace('_', ' ')}
                  </option>
                ))}
              </Form.Select>
            </Form.Group>

            <Form.Group className="mb-3" controlId="formDescription">
              <Form.Label>Описание</Form.Label>
              <Form.Control
                as="textarea"
                rows={3}
                name="description"
                value={addFormData.description}
                onChange={handleAddInputChange}
                placeholder="Введите описание (опционально)"
              />
            </Form.Group>

            <Form.Group className="mb-3" controlId="formStatusId">
              <Form.Label>Статус *</Form.Label>
              <Form.Select
                name="statusId"
                value={addFormData.statusId}
                onChange={handleAddInputChange}
                required
              >
                <option value="">Выберите статус</option>
                {statuses.length > 0 ? (
                  statuses.map((status) => (
                    <option key={status.id} value={status.id}>
                      {status.name}
                    </option>
                  ))
                ) : (
                  <option disabled>Статусы не загружены</option>
                )}
              </Form.Select>
            </Form.Group>

            <Form.Group className="mb-3" controlId="formPhoto">
              <Form.Label>Фотография</Form.Label>
              <Form.Control
                type="file"
                name="photo"
                onChange={handleAddFileChange}
                accept="image/*"
              />
            </Form.Group>

            <Button variant="primary" type="submit" disabled={statuses.length === 0}>
              Добавить
            </Button>
          </Form>
        </Modal.Body>
      </Modal>

      <Modal show={showFilterModal} onHide={handleCloseFilterModal}>
        <Modal.Header closeButton>
          <Modal.Title>Фильтры</Modal.Title>
        </Modal.Header>
        <Modal.Body>
          {filterError && <Alert variant="danger">{filterError}</Alert>}
          <Form onSubmit={handleFilterSubmit}>
            <Form.Group className="mb-3" controlId="formMinPrice">
              <Form.Label>Минимальная цена (₽)</Form.Label>
              <Form.Control
                type="number"
                step="0.01"
                name="minPrice"
                value={filterFormData.minPrice}
                onChange={handleFilterInputChange}
                placeholder="Введите минимальную цену"
                min="1"
              />
            </Form.Group>

            <Form.Group className="mb-3" controlId="formMaxPrice">
              <Form.Label>Максимальная цена (₽)</Form.Label>
              <Form.Control
                type="number"
                step="0.01"
                name="maxPrice"
                value={filterFormData.maxPrice}
                onChange={handleFilterInputChange}
                placeholder="Введите максимальную цену"
                min="1"
              />
            </Form.Group>

            <Form.Group className="mb-3" controlId="formAddress">
              <Form.Label>Адрес</Form.Label>
              <Form.Control
                type="text"
                name="address"
                value={filterFormData.address}
                onChange={handleFilterInputChange}
                placeholder="Введите часть адреса (например, Ленина)"
              />
            </Form.Group>

            <Form.Group className="mb-3" controlId="formArea">
              <Form.Label>Площадь (м²)</Form.Label>
              <Form.Control
                type="number"
                step="0.1"
                name="area"
                value={filterFormData.area}
                onChange={handleFilterInputChange}
                placeholder="Введите площадь"
                min="0"
              />
            </Form.Group>

            <Form.Group className="mb-3" controlId="formRooms">
              <Form.Label>Количество комнат</Form.Label>
              <Form.Control
                type="number"
                name="rooms"
                value={filterFormData.rooms}
                onChange={handleFilterInputChange}
                placeholder="Введите количество комнат"
                min="1"
              />
            </Form.Group>

            <Form.Group className="mb-3" controlId="formFloor">
              <Form.Label>Этаж</Form.Label>
              <Form.Control
                type="number"
                name="floor"
                value={filterFormData.floor}
                onChange={handleFilterInputChange}
                placeholder="Введите этаж"
                min="0"
              />
            </Form.Group>

            <Form.Group className="mb-3" controlId="formHousingType">
              <Form.Label>Тип жилья</Form.Label>
              <Form.Select
                name="housingType"
                value={filterFormData.housingType}
                onChange={handleFilterInputChange}
              >
                <option value="">Все типы</option>
                {housingTypes.map((type) => (
                  <option key={type} value={type}>
                    {type.replace('_', ' ')}
                  </option>
                ))}
              </Form.Select>
            </Form.Group>

            <Button variant="primary" type="submit" className="me-2">
              Применить
            </Button>
            <Button variant="secondary" onClick={handleResetFilters}>
              Сбросить
            </Button>
          </Form>
        </Modal.Body>
      </Modal>

      <Modal show={showDeleteModal} onHide={handleCloseDeleteModal}>
        <Modal.Header closeButton>
          <Modal.Title>Удалить квартиру</Modal.Title>
        </Modal.Header>
        <Modal.Body>
          {deleteError && <Alert variant="danger">{deleteError}</Alert>}
          <p>Вы уверены, что хотите удалить квартиру по адресу: <strong>{apartmentToDelete?.address}</strong>?</p>
          <p>Это действие нельзя отменить.</p>
        </Modal.Body>
        <Modal.Footer>
          <Button variant="secondary" onClick={handleCloseDeleteModal}>
            Отмена
          </Button>
          <Button variant="danger" onClick={handleDeleteSubmit}>
            Удалить
          </Button>
        </Modal.Footer>
      </Modal>
    </Container>
  );
};

export default MyApartments;