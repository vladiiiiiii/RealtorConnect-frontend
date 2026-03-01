// src/pages/Profile.jsx
import React, { useState, useEffect, useContext, useCallback } from "react";
import { Container, Row, Col, Nav, Image, Button, Modal, Form, Alert } from "react-bootstrap";
import { Link } from "react-router-dom";
import { AuthContext } from "../context/AuthContext";
import {
  API_BASE_URL,
  getMyProfile,
  updateMyProfile,
  uploadMyProfilePhoto,
  getStatuses,
  getMyApartments,
  addApartment,
  uploadApartmentPhoto,
  updateApartment,
} from "../services/api";

const Profile = () => {
  const { user, setUser } = useContext(AuthContext);

  const [profileData, setProfileData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  // Settings modal
  const [showSettingsModal, setShowSettingsModal] = useState(false);
  const [settingsFormData, setSettingsFormData] = useState({
    firstName: "",
    lastName: "",
    phone: "",
  });
  const [settingsPhoto, setSettingsPhoto] = useState(null);
  const [settingsError, setSettingsError] = useState(null);
  const [formErrors, setFormErrors] = useState({});

  // Add apartment modal
  const [showAddModal, setShowAddModal] = useState(false);
  const [addFormData, setAddFormData] = useState({
    address: "",
    rooms: "",
    area: "",
    price: "",
    description: "",
    statusId: "1",
    floor: "0",
    housingType: "Новостройка",
  });
  const [addPhoto, setAddPhoto] = useState(null);
  const [addError, setAddError] = useState(null);

  // statuses
  const [statuses, setStatuses] = useState([]);
  const [statusError, setStatusError] = useState(null);

  // edit apartment selection
  const [showSelectEditModal, setShowSelectEditModal] = useState(false);
  const [myApartments, setMyApartments] = useState([]);
  const [selectedApartmentId, setSelectedApartmentId] = useState(null);
  const [selectError, setSelectError] = useState(null);

  // edit apartment modal
  const [showEditModal, setShowEditModal] = useState(false);
  const [editFormData, setEditFormData] = useState({
    address: "",
    rooms: "",
    area: "",
    price: "",
    description: "",
    statusId: "1",
    floor: "0",
    housingType: "Новостройка",
  });
  const [editPhoto, setEditPhoto] = useState(null);
  const [editError, setEditError] = useState(null);

  const housingTypes = ["Новостройка", "Вторичное", "Нежилое_помещение"];

  const fetchProfileData = useCallback(async () => {
    if (!user) {
      setError("Пользователь не авторизован");
      setLoading(false);
      return;
    }

    try {
      const res = await getMyProfile();
      setProfileData(res.data);

      setSettingsFormData({
        firstName: res.data.firstName || "",
        lastName: res.data.lastName || "",
        phone: res.data.phone || "",
      });
    } catch (err) {
      console.error("Error fetching profile data:", err);
      setError("Не удалось загрузить данные профиля");
    } finally {
      setLoading(false);
    }
  }, [user]);

  const fetchStatuses = useCallback(async () => {
    try {
      const res = await getStatuses();
      const data = res.data?.$values || res.data;
      if (Array.isArray(data) && data.length > 0) setStatuses(data);
      else throw new Error("Statuses not array or empty");
    } catch (err) {
      console.error("Error fetching statuses:", err);
      setStatusError("Не удалось загрузить статусы. Попробуйте позже.");
      setStatuses([]);
    }
  }, []);

  const fetchMyApts = useCallback(async () => {
    try {
      const res = await getMyApartments();
      const data = res.data?.$values || res.data;
      setMyApartments(Array.isArray(data) ? data : []);
    } catch (err) {
      console.error("Error fetching my apartments:", err);
      setSelectError("Не удалось загрузить ваши квартиры.");
    }
  }, []);

  useEffect(() => {
    fetchProfileData();
    fetchStatuses();
    fetchMyApts();
  }, [fetchProfileData, fetchStatuses, fetchMyApts]);

  // ---- Settings handlers ----
  const handleSettingsInputChange = (e) => {
    const { name, value } = e.target;
    setSettingsFormData((prev) => ({ ...prev, [name]: value }));
    setFormErrors((prev) => ({ ...prev, [name]: "" }));
  };

  const handleSettingsPhotoChange = (e) => {
    setSettingsPhoto(e.target.files?.[0] || null);
  };

  const validatePhone = (phone) => {
    if (!phone) return null;
    const cleaned = phone.replace(/[^0-9+]/g, "");
    const phoneRegex = /^(?:\+7|8)\d{10}$/;
    if (!phoneRegex.test(cleaned)) {
      return "Пожалуйста, введите корректный российский номер (+79991234567 или 89991234567)";
    }
    return null;
  };

  const handleSettingsSubmit = async (e) => {
    e.preventDefault();
    setSettingsError(null);
    setFormErrors({});

    // validate phone
    const phoneErr = validatePhone(settingsFormData.phone);
    if (phoneErr) {
      setFormErrors({ phone: phoneErr });
      return;
    }

    try {
      // 1) update profile fields
      const payload = {
        firstName: settingsFormData.firstName.trim(),
        lastName: settingsFormData.lastName.trim(),
        phone: settingsFormData.phone ? settingsFormData.phone.replace(/[^0-9+]/g, "") : null,
      };

      await updateMyProfile(payload);

      // 2) upload photo if selected
      if (settingsPhoto) {
        const formData = new FormData();
        formData.append("file", settingsPhoto);
        await uploadMyProfilePhoto(formData);
      }

      // 3) refetch
      await fetchProfileData();

      // 4) update auth context (чтобы в UI сразу обновилось имя)
      setUser((prev) =>
        prev
          ? {
              ...prev,
              firstName: payload.firstName,
              lastName: payload.lastName,
              phone: payload.phone,
            }
          : prev
      );

      setShowSettingsModal(false);
      setSettingsPhoto(null);
    } catch (err) {
      console.error("Error updating profile:", err);
      setSettingsError(err.response?.data?.message || err.message || "Ошибка при обновлении профиля");
    }
  };

  // ---- Add apartment handlers ----
  const handleAddInputChange = (e) => {
    const { name, value } = e.target;
    setAddFormData((prev) => ({ ...prev, [name]: value }));
  };

  const handleAddFileChange = (e) => setAddPhoto(e.target.files?.[0] || null);

  const handleAddSubmit = async (e) => {
    e.preventDefault();
    setAddError(null);

    if (!addFormData.address || !addFormData.rooms || !addFormData.area || !addFormData.price) {
      setAddError("Пожалуйста, заполните все обязательные поля");
      return;
    }

    try {
      const apartment = {
        address: addFormData.address,
        rooms: parseInt(addFormData.rooms),
        area: parseFloat(addFormData.area),
        price: parseFloat(addFormData.price),
        description: addFormData.description || null,
        statusId: parseInt(addFormData.statusId) || 1,
        floor: parseInt(addFormData.floor) || 0,
        housingType: addFormData.housingType,
      };

      const res = await addApartment(apartment);
      const newApartmentId = res.data?.id;

      if (addPhoto && newApartmentId) {
        const fd = new FormData();
        fd.append("file", addPhoto);
        await uploadApartmentPhoto(newApartmentId, fd);
      }

      await fetchMyApts();
      handleCloseAddModal();
    } catch (err) {
      console.error("Error adding apartment:", err);
      setAddError(err.response?.data?.message || "Ошибка при добавлении квартиры");
    }
  };

  const handleCloseAddModal = () => {
    setShowAddModal(false);
    setAddError(null);
    setAddFormData({
      address: "",
      rooms: "",
      area: "",
      price: "",
      description: "",
      statusId: "1",
      floor: "0",
      housingType: "Новостройка",
    });
    setAddPhoto(null);
  };

  // ---- Select/Edit apartment ----
  const handleSelectApartmentChange = (e) => setSelectedApartmentId(e.target.value);

  const handleSelectSubmit = (e) => {
    e.preventDefault();
    setSelectError(null);

    if (!selectedApartmentId) {
      setSelectError("Пожалуйста, выберите квартиру для редактирования");
      return;
    }

    const apt = myApartments.find((x) => x.id === parseInt(selectedApartmentId));
    if (!apt) {
      setSelectError("Выбранная квартира не найдена");
      return;
    }

    setEditFormData({
      address: apt.address || "",
      rooms: apt.rooms ?? "",
      area: apt.area ?? "",
      price: apt.price ?? "",
      description: apt.description || "",
      statusId: String(apt.statusId ?? 1),
      floor: String(apt.floor ?? 0),
      housingType: apt.housingType || "Новостройка",
    });

    setShowSelectEditModal(false);
    setShowEditModal(true);
  };

  const handleEditInputChange = (e) => {
    const { name, value } = e.target;
    setEditFormData((prev) => ({ ...prev, [name]: value }));
  };

  const handleEditFileChange = (e) => setEditPhoto(e.target.files?.[0] || null);

  const handleEditSubmit = async (e) => {
    e.preventDefault();
    setEditError(null);

    if (!selectedApartmentId) {
      setEditError("Не выбрана квартира");
      return;
    }
    if (!editFormData.address || !editFormData.rooms || !editFormData.area || !editFormData.price) {
      setEditError("Пожалуйста, заполните все обязательные поля");
      return;
    }

    try {
      const aptOriginal = myApartments.find((x) => x.id === parseInt(selectedApartmentId));
      if (!aptOriginal) throw new Error("Apartment not found in myApartments");

      const payload = {
        id: parseInt(selectedApartmentId),
        address: editFormData.address,
        rooms: parseInt(editFormData.rooms),
        area: parseFloat(editFormData.area),
        price: parseFloat(editFormData.price),
        description: editFormData.description || null,
        statusId: parseInt(editFormData.statusId) || 1,
        floor: parseInt(editFormData.floor) || 0,
        housingType: editFormData.housingType,
        realtorId: aptOriginal.realtorId ?? null,
        clientId: aptOriginal.clientId ?? null,
      };

      await updateApartment(selectedApartmentId, payload);

      if (editPhoto) {
        const fd = new FormData();
        fd.append("file", editPhoto);
        await uploadApartmentPhoto(selectedApartmentId, fd);
      }

      await fetchMyApts();
      setShowEditModal(false);
      setSelectedApartmentId(null);
      setEditPhoto(null);
    } catch (err) {
      console.error("Error editing apartment:", err);
      setEditError(err.response?.data?.message || err.message || "Ошибка при редактировании квартиры");
    }
  };

  const handleCloseEditModal = () => {
    setShowEditModal(false);
    setEditError(null);
    setEditPhoto(null);
  };

  // ---- Render ----
  if (loading) return <Container className="my-5"><p>Загрузка...</p></Container>;
  if (error) return <Container className="my-5"><p>{error}</p></Container>;
  if (!profileData) return <Container className="my-5"><p>Данные профиля отсутствуют</p></Container>;

  const photoSrc = profileData.photoUrl
    ? `${API_BASE_URL}${profileData.photoUrl}`
    : "https://via.placeholder.com/300x400?text=No+Photo";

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

          {/* Добавлять/редактировать квартиры логичнее показывать только Client/Realtor */}
          {(profileData.role === "Client" || profileData.role === "Realtor") && (
            <>
              <Nav.Link as={Button} onClick={() => setShowAddModal(true)} className="sub-nav-link">
                Добавить квартиру
              </Nav.Link>
              <Nav.Link as={Button} onClick={() => setShowSelectEditModal(true)} className="sub-nav-link">
                Изменить квартиру
              </Nav.Link>
            </>
          )}
        </Nav>
      </Container>

      <Container className="my-5 profile-container">
        <Row className="align-items-center">
          <Col md={4} className="text-center">
            <Image
              src={photoSrc}
              alt={`${profileData.firstName} ${profileData.lastName}`}
              className="profile-image"
              style={{ width: "300px", height: "400px", objectFit: "cover", borderRadius: "12px" }}
            />
          </Col>

          <Col md={8} className="profile-details">
            <h2>{profileData.firstName} {profileData.lastName}</h2>

            <p><strong>Роль:</strong> {profileData.role}</p>
            <p><strong>ID:</strong> {profileData.id}</p>

            <p><strong>Номер телефона:</strong> {profileData.phone || "—"}</p>
            <p><strong>Почта:</strong> {profileData.email}</p>
          </Col>
        </Row>
      </Container>

      {/* SETTINGS MODAL */}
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
                required
              />
              <Form.Control.Feedback type="invalid">{formErrors.firstName}</Form.Control.Feedback>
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
                required
              />
              <Form.Control.Feedback type="invalid">{formErrors.lastName}</Form.Control.Feedback>
            </Form.Group>

            {/* Email read-only (пока бэк не принимает) */}
            <Form.Group className="mb-3" controlId="formEmail">
              <Form.Label>Email</Form.Label>
              <Form.Control type="email" value={profileData.email} disabled />
              <Form.Text className="text-muted">
                Email пока нельзя менять через этот экран (можно добавить позже).
              </Form.Text>
            </Form.Group>

            <Form.Group className="mb-3" controlId="formPhone">
              <Form.Label>Номер телефона</Form.Label>
              <Form.Control
                type="text"
                name="phone"
                value={settingsFormData.phone}
                onChange={handleSettingsInputChange}
                placeholder="Например +79991234567"
                isInvalid={!!formErrors.phone}
              />
              <Form.Control.Feedback type="invalid">{formErrors.phone}</Form.Control.Feedback>
            </Form.Group>

            <Form.Group className="mb-3" controlId="formPhoto">
              <Form.Label>Фотография</Form.Label>
              <Form.Control type="file" name="photo" onChange={handleSettingsPhotoChange} accept="image/*" />
            </Form.Group>

            <Button variant="primary" type="submit">
              Сохранить
            </Button>
          </Form>
        </Modal.Body>
      </Modal>

      {/* ADD APARTMENT MODAL */}
      <Modal show={showAddModal} onHide={handleCloseAddModal}>
        <Modal.Header closeButton>
          <Modal.Title>Добавить квартиру</Modal.Title>
        </Modal.Header>
        <Modal.Body>
          {addError && <Alert variant="danger">{addError}</Alert>}
          {statusError && <Alert variant="danger">{statusError}</Alert>}

          <Form onSubmit={handleAddSubmit}>
            <Form.Group className="mb-3" controlId="addAddress">
              <Form.Label>Адрес *</Form.Label>
              <Form.Control type="text" name="address" value={addFormData.address} onChange={handleAddInputChange} required />
            </Form.Group>

            <Form.Group className="mb-3" controlId="addRooms">
              <Form.Label>Комнаты *</Form.Label>
              <Form.Control type="number" name="rooms" value={addFormData.rooms} onChange={handleAddInputChange} min="1" required />
            </Form.Group>

            <Form.Group className="mb-3" controlId="addArea">
              <Form.Label>Площадь *</Form.Label>
              <Form.Control type="number" step="0.1" name="area" value={addFormData.area} onChange={handleAddInputChange} min="0" required />
            </Form.Group>

            <Form.Group className="mb-3" controlId="addPrice">
              <Form.Label>Цена *</Form.Label>
              <Form.Control type="number" step="0.01" name="price" value={addFormData.price} onChange={handleAddInputChange} min="1" required />
            </Form.Group>

            <Form.Group className="mb-3" controlId="addFloor">
              <Form.Label>Этаж</Form.Label>
              <Form.Control type="number" name="floor" value={addFormData.floor} onChange={handleAddInputChange} min="0" />
            </Form.Group>

            <Form.Group className="mb-3" controlId="addHousingType">
              <Form.Label>Тип жилья</Form.Label>
              <Form.Select name="housingType" value={addFormData.housingType} onChange={handleAddInputChange}>
                {housingTypes.map((t) => (
                  <option key={t} value={t}>{t.replace("_", " ")}</option>
                ))}
              </Form.Select>
            </Form.Group>

            <Form.Group className="mb-3" controlId="addDesc">
              <Form.Label>Описание</Form.Label>
              <Form.Control as="textarea" rows={3} name="description" value={addFormData.description} onChange={handleAddInputChange} />
            </Form.Group>

            <Form.Group className="mb-3" controlId="addStatus">
              <Form.Label>Статус</Form.Label>
              <Form.Select name="statusId" value={addFormData.statusId} onChange={handleAddInputChange} required>
                {statuses.map((s) => (
                  <option key={s.id} value={s.id}>{s.name}</option>
                ))}
              </Form.Select>
            </Form.Group>

            <Form.Group className="mb-3" controlId="addPhoto">
              <Form.Label>Фото</Form.Label>
              <Form.Control type="file" onChange={handleAddFileChange} accept="image/*" />
            </Form.Group>

            <Button variant="primary" type="submit" disabled={statuses.length === 0}>
              Добавить
            </Button>
          </Form>
        </Modal.Body>
      </Modal>

      {/* SELECT EDIT MODAL */}
      <Modal show={showSelectEditModal} onHide={() => setShowSelectEditModal(false)}>
        <Modal.Header closeButton>
          <Modal.Title>Выберите квартиру</Modal.Title>
        </Modal.Header>
        <Modal.Body>
          {selectError && <Alert variant="danger">{selectError}</Alert>}
          <Form onSubmit={handleSelectSubmit}>
            <Form.Group className="mb-3" controlId="selectApartment">
              <Form.Label>Квартира *</Form.Label>
              <Form.Select value={selectedApartmentId || ""} onChange={handleSelectApartmentChange} required>
                <option value="">Выберите квартиру</option>
                {myApartments.map((apt) => (
                  <option key={apt.id} value={apt.id}>
                    {apt.address} (ID: {apt.id})
                  </option>
                ))}
              </Form.Select>
            </Form.Group>
            <Button variant="primary" type="submit">Редактировать</Button>
          </Form>
        </Modal.Body>
      </Modal>

      {/* EDIT MODAL */}
      <Modal show={showEditModal} onHide={handleCloseEditModal}>
        <Modal.Header closeButton>
          <Modal.Title>Редактировать квартиру</Modal.Title>
        </Modal.Header>
        <Modal.Body>
          {editError && <Alert variant="danger">{editError}</Alert>}
          {statusError && <Alert variant="danger">{statusError}</Alert>}

          <Form onSubmit={handleEditSubmit}>
            <Form.Group className="mb-3" controlId="editAddress">
              <Form.Label>Адрес *</Form.Label>
              <Form.Control type="text" name="address" value={editFormData.address} onChange={handleEditInputChange} required />
            </Form.Group>

            <Form.Group className="mb-3" controlId="editRooms">
              <Form.Label>Комнаты *</Form.Label>
              <Form.Control type="number" name="rooms" value={editFormData.rooms} onChange={handleEditInputChange} min="1" required />
            </Form.Group>

            <Form.Group className="mb-3" controlId="editArea">
              <Form.Label>Площадь *</Form.Label>
              <Form.Control type="number" step="0.1" name="area" value={editFormData.area} onChange={handleEditInputChange} min="0" required />
            </Form.Group>

            <Form.Group className="mb-3" controlId="editPrice">
              <Form.Label>Цена *</Form.Label>
              <Form.Control type="number" step="0.01" name="price" value={editFormData.price} onChange={handleEditInputChange} min="1" required />
            </Form.Group>

            <Form.Group className="mb-3" controlId="editFloor">
              <Form.Label>Этаж</Form.Label>
              <Form.Control type="number" name="floor" value={editFormData.floor} onChange={handleEditInputChange} min="0" />
            </Form.Group>

            <Form.Group className="mb-3" controlId="editHousingType">
              <Form.Label>Тип жилья</Form.Label>
              <Form.Select name="housingType" value={editFormData.housingType} onChange={handleEditInputChange}>
                {housingTypes.map((t) => (
                  <option key={t} value={t}>{t.replace("_", " ")}</option>
                ))}
              </Form.Select>
            </Form.Group>

            <Form.Group className="mb-3" controlId="editDesc">
              <Form.Label>Описание</Form.Label>
              <Form.Control as="textarea" rows={3} name="description" value={editFormData.description} onChange={handleEditInputChange} />
            </Form.Group>

            <Form.Group className="mb-3" controlId="editStatus">
              <Form.Label>Статус *</Form.Label>
              <Form.Select name="statusId" value={editFormData.statusId} onChange={handleEditInputChange} required>
                {statuses.map((s) => (
                  <option key={s.id} value={s.id}>{s.name}</option>
                ))}
              </Form.Select>
            </Form.Group>

            <Form.Group className="mb-3" controlId="editPhoto">
              <Form.Label>Фото</Form.Label>
              <Form.Control type="file" onChange={handleEditFileChange} accept="image/*" />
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