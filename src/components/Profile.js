import React, { useState, useEffect, useContext, useCallback } from 'react';
import { Container, Row, Col, Nav, Image, Button, Modal, Form, Alert } from 'react-bootstrap';
import { Link } from 'react-router-dom';
import axios from 'axios';
import { AuthContext } from '../context/AuthContext';

const Profile = () => {
  const { user, setUser } = useContext(AuthContext);
  const [profileData, setProfileData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const [showSettingsModal, setShowSettingsModal] = useState(false);
  const [settingsFormData, setSettingsFormData] = useState({
    firstName: '',
    lastName: '',
    email: '',
    phone: '',
  });
  const [settingsPhoto, setSettingsPhoto] = useState(null);
  const [settingsError, setSettingsError] = useState(null);
  const [formErrors, setFormErrors] = useState({});

  const [showAddModal, setShowAddModal] = useState(false);
  const [addFormData, setAddFormData] = useState({
    address: '',
    rooms: '',
    area: '',
    price: '',
    description: '',
    statusId: '1',
  });
  const [addPhoto, setAddPhoto] = useState(null);
  const [addError, setAddError] = useState(null);
  const [statuses, setStatuses] = useState([]);
  const [statusError, setStatusError] = useState(null);

  const [showSelectEditModal, setShowSelectEditModal] = useState(false);
  const [myApartments, setMyApartments] = useState([]);
  const [selectedApartmentId, setSelectedApartmentId] = useState(null);
  const [selectError, setSelectError] = useState(null);

  const [showEditModal, setShowEditModal] = useState(false);
  const [editFormData, setEditFormData] = useState({
    address: '',
    rooms: '',
    area: '',
    price: '',
    description: '',
    statusId: '',
  });
  const [editPhoto, setEditPhoto] = useState(null);
  const [editError, setEditError] = useState(null);

  const fetchProfileData = useCallback(async () => {
    if (!user) {
      setError('Пользователь не авторизован');
      setLoading(false);
      return;
    }

    try {
      const role = user.role;
      const userId = user.id;
      const token = localStorage.getItem('token');
      const endpoint =
        role === 'Realtor'
          ? `http://localhost:5000/api/realtors/${userId}`
          : `http://localhost:5000/api/clientprofile/me`;

      const response = await axios.get(endpoint, {
        headers: {
          Authorization: `Bearer ${token}`,
        },
      });

      setProfileData(response.data);
      setSettingsFormData({
        firstName: response.data.firstName || '',
        lastName: response.data.lastName || '',
        email: response.data.email || '',
        phone: response.data.phone || '',
      });
    } catch (err) {
      console.error('Error fetching profile data:', err);
      setError('Не удалось загрузить данные профиля');
    } finally {
      setLoading(false);
    }
  }, [user]);

  const fetchStatuses = useCallback(async () => {
    try {
      const response = await axios.get('http://localhost:5000/api/apartments/statuses');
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
  }, []);

  const fetchMyApartments = useCallback(async () => {
    try {
      const response = await axios.get('http://localhost:5000/api/apartments/my-apartments', {
        headers: {
          Authorization: `Bearer ${localStorage.getItem('token')}`,
        },
      });
      const apartmentsData = response.data.$values || response.data;
      setMyApartments(apartmentsData);
    } catch (err) {
      console.error('Error fetching my apartments:', err);
      setSelectError('Не удалось загрузить ваши квартиры.');
    }
  }, []);

  useEffect(() => {
    fetchProfileData();
    fetchStatuses();
    fetchMyApartments();
  }, [user, fetchProfileData, fetchStatuses, fetchMyApartments]);

  const handleSettingsInputChange = (e) => {
    const { name, value } = e.target;
    setSettingsFormData({ ...settingsFormData, [name]: value });
    setFormErrors({ ...formErrors, [name]: '' });
  };

  const handleSettingsPhotoChange = (e) => {
    setSettingsPhoto(e.target.files[0]);
  };

  const validateForm = () => {
    const errors = {};
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    const phoneRegex = /^(?:\+7|8)\d{10}$/;

    if (settingsFormData.email && settingsFormData.email !== profileData.email) {
      if (!emailRegex.test(settingsFormData.email)) {
        errors.email = 'Пожалуйста, введите корректный email';
      }
    }

    if (settingsFormData.phone && settingsFormData.phone !== profileData.phone) {
      const cleanedPhone = settingsFormData.phone.replace(/[^0-9+]/g, '');
      if (!phoneRegex.test(cleanedPhone)) {
        errors.phone = 'Пожалуйста, введите корректный российский номер телефона (например, +79991234567 или 89991234567)';
      }
    }

    return errors;
  };

  const handleSettingsSubmit = async (e) => {
    e.preventDefault();
    setSettingsError(null);
    setFormErrors({});

    const validationErrors = validateForm();
    if (Object.keys(validationErrors).length > 0) {
      setFormErrors(validationErrors);
      return;
    }

    try {
      const role = user.role;
      const userId = user.id.toString();
      const endpoint =
        role === 'Realtor'
          ? `http://localhost:5000/api/realtors/${userId}`
          : `http://localhost:5000/api/clientprofile/me`;

      const updatedProfile = { id: userId };
      if (settingsFormData.firstName && settingsFormData.firstName !== profileData.firstName) {
        updatedProfile.firstName = settingsFormData.firstName;
      }
      if (settingsFormData.lastName && settingsFormData.lastName !== profileData.lastName) {
        updatedProfile.lastName = settingsFormData.lastName;
      }
      if (settingsFormData.email && settingsFormData.email !== profileData.email) {
        updatedProfile.email = settingsFormData.email;
      }
      if (settingsFormData.phone && settingsFormData.phone !== profileData.phone) {
        updatedProfile.phone = settingsFormData.phone.replace(/[^0-9+]/g, '');
      }

      const hasProfileChanges = Object.keys(updatedProfile).length > 1;
      let profileUpdated = false;

      // Обновляем данные профиля
      if (hasProfileChanges) {
        try {
          await axios.put(endpoint, updatedProfile, {
            headers: {
              Authorization: `Bearer ${localStorage.getItem('token')}`,
            },
          });
          profileUpdated = true;
        } catch (err) {
          console.error('Error updating profile data:', err);
          throw new Error(err.response?.data?.message || 'Не удалось обновить данные профиля');
        }
      }

      // Загружаем фото, если выбрано
      if (settingsPhoto) {
        try {
          const formDataPhoto = new FormData();
          formDataPhoto.append('file', settingsPhoto);
          const photoEndpoint =
            role === 'Realtor'
              ? `http://localhost:5000/api/realtors/${userId}/upload-photo`
              : `http://localhost:5000/api/clients/${userId}/upload-photo`;

          await axios.post(photoEndpoint, formDataPhoto, {
            headers: {
              Authorization: `Bearer ${localStorage.getItem('token')}`,
              'Content-Type': 'multipart/form-data',
            },
          });
        } catch (err) {
          console.error('Error uploading photo:', err);
          // Если данные профиля уже обновлены, не прерываем выполнение
          if (profileUpdated || !hasProfileChanges) {
            setSettingsError('Данные профиля обновлены, но не удалось загрузить фото: ' + (err.response?.data?.message || 'Ошибка загрузки'));
          } else {
            throw new Error('Не удалось загрузить фото: ' + (err.response?.data?.message || 'Ошибка загрузки'));
          }
        }
      }

      // Получаем актуальные данные с сервера
      try {
        await fetchProfileData();
      } catch (err) {
        console.error('Error fetching updated profile data:', err);
        // Если данные профиля уже обновлены, показываем предупреждение, но не ошибку
        if (profileUpdated || settingsPhoto) {
          setSettingsError('Данные обновлены, но не удалось загрузить актуальную информацию: ' + (err.response?.data?.message || 'Ошибка загрузки'));
        } else {
          throw new Error('Не удалось загрузить актуальные данные профиля');
        }
      }

      // Обновляем данные пользователя в контексте
      setUser({
        ...user,
        firstName: settingsFormData.firstName || user.firstName,
        lastName: settingsFormData.lastName || user.lastName,
        email: settingsFormData.email || user.email,
        phone: settingsFormData.phone || user.phone,
      });

      setShowSettingsModal(false);
    } catch (err) {
      console.error('Error in handleSettingsSubmit:', err);
      setSettingsError(err.message || 'Ошибка при обновлении профиля');
    }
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

    if (!addFormData.address || !addFormData.rooms || !addFormData.area || !addFormData.price) {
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

    try {
      const newApartment = {
        address: addFormData.address,
        rooms: parseInt(addFormData.rooms),
        area: parseFloat(addFormData.area),
        price: parseFloat(addFormData.price),
        description: addFormData.description || null,
        statusId: parseInt(addFormData.statusId) || 1,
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

      const updatedApartments = await axios.get('http://localhost:5000/api/apartments/my-apartments', {
        headers: {
          Authorization: `Bearer ${localStorage.getItem('token')}`,
        },
      });
      setMyApartments(updatedApartments.data.$values || updatedApartments.data);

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
    });
    setAddPhoto(null);
  };

  const handleSelectApartmentChange = (e) => {
    setSelectedApartmentId(e.target.value);
  };

  const handleSelectSubmit = (e) => {
    e.preventDefault();
    setSelectError(null);

    if (!selectedApartmentId) {
      setSelectError('Пожалуйста, выберите квартиру для редактирования');
      return;
    }

    const selectedApartment = myApartments.find((apt) => apt.id === parseInt(selectedApartmentId));
    if (selectedApartment) {
      setEditFormData({
        address: selectedApartment.address,
        rooms: selectedApartment.rooms,
        area: selectedApartment.area,
        price: selectedApartment.price,
        description: selectedApartment.description || '',
        statusId: selectedApartment.statusId.toString(),
      });
      setShowSelectEditModal(false);
      setShowEditModal(true);
    } else {
      setSelectError('Выбранная квартира не найдена');
    }
  };

  const handleEditInputChange = (e) => {
    const { name, value } = e.target;
    setEditFormData({ ...editFormData, [name]: value });
  };

  const handleEditFileChange = (e) => {
    setEditPhoto(e.target.files[0]);
  };

  const handleEditSubmit = async (e) => {
    e.preventDefault();
    setEditError(null);

    if (!editFormData.address || !editFormData.rooms || !editFormData.area || !editFormData.price) {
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

    try {
      const updatedApartment = {
        id: parseInt(selectedApartmentId),
        address: editFormData.address,
        rooms: parseInt(editFormData.rooms),
        area: parseFloat(editFormData.area),
        price: parseFloat(editFormData.price),
        description: editFormData.description || null,
        statusId: parseInt(editFormData.statusId),
        realtorId: myApartments.find((apt) => apt.id === parseInt(selectedApartmentId)).realtorId,
        clientId: myApartments.find((apt) => apt.id === parseInt(selectedApartmentId)).clientId,
      };

      await axios.put(`http://localhost:5000/api/apartments/${selectedApartmentId}`, updatedApartment, {
        headers: {
          Authorization: `Bearer ${localStorage.getItem('token')}`,
        },
      });

      if (editPhoto) {
        const formDataPhoto = new FormData();
        formDataPhoto.append('file', editPhoto);
        await axios.post(`http://localhost:5000/api/apartments/${selectedApartmentId}/upload-photo`, formDataPhoto, {
          headers: {
            Authorization: `Bearer ${localStorage.getItem('token')}`,
            'Content-Type': 'multipart/form-data',
          },
        });
      }

      const updatedApartments = await axios.get('http://localhost:5000/api/apartments/my-apartments', {
        headers: {
          Authorization: `Bearer ${localStorage.getItem('token')}`,
        },
      });
      setMyApartments(updatedApartments.data.$values || updatedApartments.data);

      setShowEditModal(false);
      setSelectedApartmentId(null);
    } catch (err) {
      console.error('Error editing apartment:', err);
      setEditError(err.response?.data?.message || 'Ошибка при редактировании квартиры');
    }
  };

  const handleCloseEditModal = () => {
    setShowEditModal(false);
    setEditError(null);
    setEditFormData({
      address: '',
      rooms: '',
      area: '',
      price: '',
      description: '',
      statusId: '',
    });
    setEditPhoto(null);
  };

  if (loading) {
    return <Container className="my-5"><p>Загрузка данных...</p></Container>;
  }

  if (error) {
    return <Container className="my-5"><p>{error}</p></Container>;
  }

  if (!profileData) {
    return <Container className="my-5"><p>Данные профиля отсутствуют</p></Container>;
  }

  return (
    <div>
      <Container className="my-4">
        <Nav className="sub-nav">
          <Nav.Link as={Button} onClick={() => setShowSettingsModal(true)} className="sub-nav-link">
            Настройки
          </Nav.Link>
          <Nav.Link as={Link} to="/" className="sub-nav-link">
            Главная
          </Nav.Link>
          <Nav.Link as={Button} onClick={() => setShowAddModal(true)} className="sub-nav-link">
            Добавить квартиру
          </Nav.Link>
          <Nav.Link as={Button} onClick={() => setShowSelectEditModal(true)} className="sub-nav-link">
            Изменить квартиру
          </Nav.Link>
        </Nav>
      </Container>

      <Container className="my-5 profile-container">
        <Row className="align-items-center">
          <Col md={4} className="text-center">
            <Image
              src={
                profileData.photoUrl
                  ? `http://localhost:5000${profileData.photoUrl}`
                  : 'https://via.placeholder.com/150'
              }
              alt={`${profileData.firstName} ${profileData.lastName}`}
              className="profile-image"
              style={{ width: '300px', height: '400px', objectFit: 'cover' }}
            />
          </Col>
          <Col md={8} className="profile-details">
            <h2>
              {profileData.firstName} {profileData.lastName}
            </h2>
            <p>
              <strong>ID:</strong> {profileData.id}
            </p>
            <p>
              <strong>ID группы:</strong> {profileData.groupId || profileData.groupClientId || 'None'}
            </p>
            <p>
              <strong>Номер телефона:</strong> {profileData.phone}
            </p>
            <p>
              <strong>Почта:</strong> {profileData.email}
            </p>
          </Col>
        </Row>
      </Container>

      <Modal show={showSettingsModal} onHide={() => setShowSettingsModal(false)}>
        <Modal.Header closeButton>
          <Modal.Title>Настройки профиля</Modal.Title>
        </Modal.Header>
        <Modal.Body>
          {settingsError && <Alert variant="warning">{settingsError}</Alert>}
          <Form onSubmit={handleSettingsSubmit}>
            <Form.Group className="mb-3" controlId="formFirstName">
              <Form.Label>Имя</Form.Label>
              <Form.Control
                type="text"
                name="firstName"
                value={settingsFormData.firstName}
                onChange={handleSettingsInputChange}
                placeholder="Введите имя"
                isInvalid={!!formErrors.firstName}
              />
              <Form.Control.Feedback type="invalid">
                {formErrors.firstName}
              </Form.Control.Feedback>
            </Form.Group>

            <Form.Group className="mb-3" controlId="formLastName">
              <Form.Label>Фамилия</Form.Label>
              <Form.Control
                type="text"
                name="lastName"
                value={settingsFormData.lastName}
                onChange={handleSettingsInputChange}
                placeholder="Введите фамилию"
                isInvalid={!!formErrors.lastName}
              />
              <Form.Control.Feedback type="invalid">
                {formErrors.lastName}
              </Form.Control.Feedback>
            </Form.Group>

            <Form.Group className="mb-3" controlId="formEmail">
              <Form.Label>Email</Form.Label>
              <Form.Control
                type="email"
                name="email"
                value={settingsFormData.email}
                onChange={handleSettingsInputChange}
                placeholder="Введите email"
                isInvalid={!!formErrors.email}
              />
              <Form.Control.Feedback type="invalid">
                {formErrors.email}
              </Form.Control.Feedback>
            </Form.Group>

            <Form.Group className="mb-3" controlId="formPhone">
              <Form.Label>Номер телефона</Form.Label>
              <Form.Control
                type="text"
                name="phone"
                value={settingsFormData.phone}
                onChange={handleSettingsInputChange}
                placeholder="Введите номер телефона (например, +79991234567)"
                isInvalid={!!formErrors.phone}
              />
              <Form.Control.Feedback type="invalid">
                {formErrors.phone}
              </Form.Control.Feedback>
            </Form.Group>

            <Form.Group className="mb-3" controlId="formPhoto">
              <Form.Label>Фотография</Form.Label>
              <Form.Control
                type="file"
                name="photo"
                onChange={handleSettingsPhotoChange}
                accept="image/*"
              />
            </Form.Group>

            <Button variant="primary" type="submit">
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

      <Modal show={showSelectEditModal} onHide={() => setShowSelectEditModal(false)}>
        <Modal.Header closeButton>
          <Modal.Title>Выберите квартиру для редактирования</Modal.Title>
        </Modal.Header>
        <Modal.Body>
          {selectError && <Alert variant="danger">{selectError}</Alert>}
          <Form onSubmit={handleSelectSubmit}>
            <Form.Group className="mb-3" controlId="formApartmentSelect">
              <Form.Label>Квартира *</Form.Label>
              <Form.Select
                value={selectedApartmentId || ''}
                onChange={handleSelectApartmentChange}
                required
              >
                <option value="">Выберите квартиру</option>
                {myApartments.length > 0 ? (
                  myApartments.map((apartment) => (
                    <option key={apartment.id} value={apartment.id}>
                      {apartment.address} (ID: {apartment.id})
                    </option>
                  ))
                ) : (
                  <option disabled>У вас нет квартир</option>
                )}
              </Form.Select>
            </Form.Group>

            <Button variant="primary" type="submit">
              Редактировать
            </Button>
          </Form>
        </Modal.Body>
      </Modal>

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
                onChange={handleEditFileChange}
                accept="image/*"
              />
            </Form.Group>

            <Button variant="primary" type="submit" disabled={statuses.length === 0}>
              Сохранить
            </Button>
          </Form>
        </Modal.Body>
      </Modal>
    </div>
  );
};

export default Profile;