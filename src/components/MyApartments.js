import React, { useContext, useEffect, useMemo, useState } from "react";
import {
  Container,
  Row,
  Col,
  Card,
  Button,
  Modal,
  Form,
  Alert,
  Nav,
  Badge,
} from "react-bootstrap";
import { Link } from "react-router-dom";
import { AuthContext } from "../context/AuthContext";
import {
  API_BASE_URL,
  getMyApartments,
  getStatuses,
  getRegions,
  addApartment,
  updateApartment,
  deleteApartment,
  uploadApartmentPhoto,
  completeApartment,
  reopenApartment,
} from "../services/api";

const normalizeList = (x) => {
  if (!x) return [];
  if (Array.isArray(x)) return x;
  if (x.$values && Array.isArray(x.$values)) return x.$values;
  if (x.data && Array.isArray(x.data)) return x.data;
  if (x.data && x.data.$values && Array.isArray(x.data.$values)) return x.data.$values;
  return [];
};

const normalizeAddressInput = (value) => {
  if (!value) return "";

  return value.replace(/\s+/g, " ").replace(/\s*,\s*/g, ", ").trim();
};

const validateAddress = (address) => {
  const normalized = normalizeAddressInput(address);

  if (!normalized) {
    return "Введите адрес";
  }

  if (normalized.length < 8) {
    return "Адрес слишком короткий";
  }

  const parts = normalized
    .split(",")
    .map((x) => x.trim())
    .filter(Boolean);

  if (parts.length < 3) {
    return "Введите адрес в формате: Город, улица, дом";
  }

  const hasHouseNumber = /\d+[а-яА-Яa-zA-Z0-9/-]*$/.test(parts[parts.length - 1]);
  if (!hasHouseNumber) {
    return "В адресе должен быть указан номер дома";
  }

  return "";
};

const FALLBACK_IMAGE =
  "data:image/svg+xml;utf8," +
  encodeURIComponent(`
    <svg xmlns="http://www.w3.org/2000/svg" width="300" height="200">
      <rect width="100%" height="100%" fill="#e5e7eb"/>
      <text x="50%" y="50%" dominant-baseline="middle" text-anchor="middle"
            font-family="Arial" font-size="20" fill="#6b7280">
        Нет фото
      </text>
    </svg>
  `);

const emptyApartmentForm = {
  address: "",
  rooms: "",
  area: "",
  price: "",
  description: "",
  statusId: "1",
  floor: "",
  housingType: "Новостройка",
  regionId: "",
};

const MyApartments = () => {
  const { user } = useContext(AuthContext);

  const [activeTab, setActiveTab] = useState("active");

  const [apartments, setApartments] = useState([]);
  const [statuses, setStatuses] = useState([]);
  const [regions, setRegions] = useState([]);

  const [loading, setLoading] = useState(true);
  const [listLoading, setListLoading] = useState(false);
  const [error, setError] = useState("");

  const [statusError, setStatusError] = useState("");
  const [regionsError, setRegionsError] = useState("");

  const [showAddModal, setShowAddModal] = useState(false);
  const [addFormData, setAddFormData] = useState({ ...emptyApartmentForm });
  const [addPhoto, setAddPhoto] = useState(null);
  const [addError, setAddError] = useState("");

  const [showEditModal, setShowEditModal] = useState(false);
  const [selectedApartment, setSelectedApartment] = useState(null);
  const [editFormData, setEditFormData] = useState({ ...emptyApartmentForm });
  const [editPhoto, setEditPhoto] = useState(null);
  const [editError, setEditError] = useState("");

  const [showDeleteModal, setShowDeleteModal] = useState(false);
  const [apartmentToDelete, setApartmentToDelete] = useState(null);
  const [deleteError, setDeleteError] = useState("");

  const [actionError, setActionError] = useState("");
  const [actionLoadingId, setActionLoadingId] = useState(null);

  const housingTypes = useMemo(
    () => ["Новостройка", "Вторичное", "Нежилое_помещение"],
    []
  );

  const isCompletedView = activeTab === "completed";

  const loadStatusesAndRegions = async () => {
    try {
      const [statusesRes, regionsRes] = await Promise.all([getStatuses(), getRegions()]);
      setStatuses(normalizeList(statusesRes.data));
      setRegions(normalizeList(regionsRes.data));
      setStatusError("");
      setRegionsError("");
    } catch (err) {
      console.error("Error loading statuses/regions:", err);
      setStatuses([]);
      setRegions([]);
      setStatusError("Не удалось загрузить статусы.");
      setRegionsError("Не удалось загрузить регионы.");
    }
  };

  const loadMyApartments = async (completedValue, showMainLoader = false) => {
    try {
      if (showMainLoader) {
        setLoading(true);
      } else {
        setListLoading(true);
      }

      setError("");
      setActionError("");

      const res = await getMyApartments(completedValue);
      setApartments(normalizeList(res.data));
    } catch (err) {
      console.error("Error loading my apartments:", err);
      setError("Не удалось загрузить квартиры.");
      setApartments([]);
    } finally {
      if (showMainLoader) {
        setLoading(false);
      } else {
        setListLoading(false);
      }
    }
  };

  const loadInitialData = async () => {
    await Promise.all([loadStatusesAndRegions(), loadMyApartments(false, true)]);
  };

  const reloadCurrentTab = async () => {
    await loadMyApartments(isCompletedView, false);
  };

  useEffect(() => {
    loadInitialData();
  }, []);

  useEffect(() => {
    if (!loading) {
      loadMyApartments(isCompletedView, false);
    }
  }, [activeTab]);

  const handleAddInputChange = (e) => {
    const { name, value } = e.target;

    setAddFormData((prev) => ({
      ...prev,
      [name]: name === "address" ? normalizeAddressInput(value) : value,
    }));
  };

  const handleEditInputChange = (e) => {
    const { name, value } = e.target;

    setEditFormData((prev) => ({
      ...prev,
      [name]: name === "address" ? normalizeAddressInput(value) : value,
    }));
  };

  const handleAddFileChange = (e) => {
    setAddPhoto(e.target.files?.[0] || null);
  };

  const handleEditFileChange = (e) => {
    setEditPhoto(e.target.files?.[0] || null);
  };

  const closeAddModal = () => {
    setShowAddModal(false);
    setAddError("");
    setAddFormData({ ...emptyApartmentForm });
    setAddPhoto(null);
  };

  const closeEditModal = () => {
    setShowEditModal(false);
    setEditError("");
    setSelectedApartment(null);
    setEditFormData({ ...emptyApartmentForm });
    setEditPhoto(null);
  };

  const validateApartmentForm = (formData) => {
    if (
      !formData.address ||
      !formData.rooms ||
      !formData.area ||
      !formData.price ||
      !formData.housingType ||
      !formData.regionId
    ) {
      return "Пожалуйста, заполните все обязательные поля, включая регион";
    }

    const addressError = validateAddress(formData.address);
    if (addressError) {
      return addressError;
    }

    if (parseInt(formData.rooms, 10) < 1) {
      return "Количество комнат должно быть больше 0";
    }

    if (parseFloat(formData.area) < 0) {
      return "Площадь не может быть меньше 0";
    }

    if (parseFloat(formData.price) <= 0) {
      return "Цена должна быть больше 0";
    }

    if (formData.floor !== "" && parseInt(formData.floor, 10) < 0) {
      return "Этаж не может быть меньше 0";
    }

    if (isNaN(parseInt(formData.statusId, 10))) {
      return "Пожалуйста, выберите статус";
    }

    if (isNaN(parseInt(formData.regionId, 10))) {
      return "Пожалуйста, выберите регион";
    }

    return "";
  };

  const handleAddSubmit = async (e) => {
    e.preventDefault();
    setAddError("");

    const validationError = validateApartmentForm(addFormData);
    if (validationError) {
      setAddError(validationError);
      return;
    }

    try {
      const payload = {
        address: normalizeAddressInput(addFormData.address),
        rooms: parseInt(addFormData.rooms, 10),
        area: parseFloat(addFormData.area),
        price: parseFloat(addFormData.price),
        description: addFormData.description || null,
        statusId: parseInt(addFormData.statusId, 10),
        floor: parseInt(addFormData.floor, 10) || 0,
        housingType: addFormData.housingType,
        regionId: parseInt(addFormData.regionId, 10),
      };

      const res = await addApartment(payload);
      const apartmentId = res.data?.id;

      if (addPhoto && apartmentId) {
        const formDataPhoto = new FormData();
        formDataPhoto.append("file", addPhoto);
        await uploadApartmentPhoto(apartmentId, formDataPhoto);
      }

      if (activeTab !== "active") {
        setActiveTab("active");
      } else {
        await loadMyApartments(false, false);
      }

      closeAddModal();
    } catch (err) {
      console.error("Error adding apartment:", err);
      setAddError(err.response?.data?.message || "Ошибка при добавлении квартиры");
    }
  };

  const handleShowEditModal = (apartment) => {
    setSelectedApartment(apartment);
    setEditError("");
    setEditPhoto(null);

    setEditFormData({
      address: apartment.address || "",
      rooms: apartment.rooms?.toString() || "",
      area: apartment.area?.toString() || "",
      price: apartment.price?.toString() || "",
      description: apartment.description || "",
      statusId: apartment.statusId?.toString() || "1",
      floor: apartment.floor?.toString() || "0",
      housingType: apartment.housingType || "Новостройка",
      regionId: apartment.regionId?.toString() || "",
    });

    setShowEditModal(true);
  };

  const handleEditSubmit = async (e) => {
    e.preventDefault();
    setEditError("");

    if (!selectedApartment) {
      setEditError("Квартира не выбрана");
      return;
    }

    const validationError = validateApartmentForm(editFormData);
    if (validationError) {
      setEditError(validationError);
      return;
    }

    try {
      const payload = {
        id: selectedApartment.id,
        address: normalizeAddressInput(editFormData.address),
        rooms: parseInt(editFormData.rooms, 10),
        area: parseFloat(editFormData.area),
        price: parseFloat(editFormData.price),
        description: editFormData.description || null,
        statusId: parseInt(editFormData.statusId, 10),
        floor: parseInt(editFormData.floor, 10) || 0,
        housingType: editFormData.housingType,
        regionId: parseInt(editFormData.regionId, 10),
        realtorId: selectedApartment.realtorId,
        clientId: selectedApartment.clientId,
      };

      await updateApartment(selectedApartment.id, payload);

      if (editPhoto) {
        const formDataPhoto = new FormData();
        formDataPhoto.append("file", editPhoto);
        await uploadApartmentPhoto(selectedApartment.id, formDataPhoto);
      }

      await reloadCurrentTab();
      closeEditModal();
    } catch (err) {
      console.error("Error editing apartment:", err);
      setEditError(err.response?.data?.message || "Ошибка при редактировании квартиры");
    }
  };

  const handleShowDeleteModal = (apartment) => {
    setApartmentToDelete(apartment);
    setDeleteError("");
    setShowDeleteModal(true);
  };

  const handleCloseDeleteModal = () => {
    setShowDeleteModal(false);
    setApartmentToDelete(null);
    setDeleteError("");
  };

  const handleDeleteSubmit = async () => {
    if (!apartmentToDelete) return;

    setDeleteError("");

    try {
      await deleteApartment(apartmentToDelete.id);

      setApartments((prev) => prev.filter((apt) => apt.id !== apartmentToDelete.id));
      handleCloseDeleteModal();
    } catch (err) {
      console.error("Error deleting apartment:", err);
      setDeleteError(err.response?.data?.message || "Ошибка при удалении квартиры");
    }
  };

  const handleCompleteApartment = async (apartmentId) => {
    try {
      setActionError("");
      setActionLoadingId(apartmentId);
      await completeApartment(apartmentId);
      setApartments((prev) => prev.filter((apt) => apt.id !== apartmentId));
    } catch (err) {
      console.error("Error completing apartment:", err);
      setActionError(err.response?.data?.message || "Не удалось завершить объявление");
    } finally {
      setActionLoadingId(null);
    }
  };

  const handleReopenApartment = async (apartmentId) => {
    try {
      setActionError("");
      setActionLoadingId(apartmentId);
      await reopenApartment(apartmentId);
      setApartments((prev) => prev.filter((apt) => apt.id !== apartmentId));
    } catch (err) {
      console.error("Error reopening apartment:", err);
      setActionError(err.response?.data?.message || "Не удалось вернуть объявление");
    } finally {
      setActionLoadingId(null);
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

        <Nav.Link
          as={Button}
          onClick={() => setShowAddModal(true)}
          className="sub-nav-link"
        >
          Добавить квартиру
        </Nav.Link>

        <Nav.Link as={Link} to="/profile" className="sub-nav-link">
          Профиль
        </Nav.Link>
      </Nav>

      {error && <Alert variant="danger">{error}</Alert>}
      {statusError && <Alert variant="danger">{statusError}</Alert>}
      {regionsError && <Alert variant="danger">{regionsError}</Alert>}
      {actionError && <Alert variant="danger">{actionError}</Alert>}

      <div className="my-apartments-header">
        <h1 className="mb-0">Мои квартиры</h1>

        <div className="apartments-switch">
          <button
            type="button"
            className={activeTab === "active" ? "switch-btn active" : "switch-btn"}
            onClick={() => setActiveTab("active")}
          >
            Активные
          </button>

          <button
            type="button"
            className={activeTab === "completed" ? "switch-btn active" : "switch-btn"}
            onClick={() => setActiveTab("completed")}
          >
            Завершённые
          </button>
        </div>
      </div>

      {listLoading ? (
        <p>Обновление списка...</p>
      ) : (
        <Row>
          {apartments.length > 0 ? (
            apartments.map((apartment) => (
              <Col key={apartment.id} xs={12} sm={6} md={4} lg={3} className="mb-4">
                <Link to={`/apartments/${apartment.id}`} className="card-link">
                  <Card
                    style={{ height: "100%" }}
                    className={`apartments-card ${
                      apartment.isCompleted ? "completed-card" : ""
                    }`}
                  >
                    {apartment.isCompleted && (
                      <div className="completed-badge">ЗАВЕРШЕНО</div>
                    )}

                    <Card.Img
                      variant="top"
                      src={
                        apartment.photoUrl
                          ? `${API_BASE_URL}${apartment.photoUrl}`
                          : FALLBACK_IMAGE
                      }
                      onError={(e) => {
                        e.currentTarget.src = FALLBACK_IMAGE;
                      }}
                      alt={apartment.address}
                      style={{ height: "200px", objectFit: "cover" }}
                    />

                    <Card.Body className="d-flex flex-column">
                      <Card.Text>
                        <strong>{apartment.rooms}-комнатная квартира</strong>
                        <br />
                        Регион: {apartment.region?.name || "Не указан"}
                        <br />
                        Площадь: {apartment.area} м²
                        <br />
                        Этаж: {apartment.floor}
                        <br />
                        Тип жилья: {String(apartment.housingType).replace("_", " ")}
                        <br />
                        Цена: {Number(apartment.price || 0).toLocaleString()} ₽
                        <br />
                        Адрес: {apartment.address}
                        <br />
                        Статус видимости:{" "}
                        <Badge bg={apartment.statusId === 1 ? "success" : "secondary"}>
                          {apartment.status?.name || "Неизвестно"}
                        </Badge>
                        {apartment.completedAtUtc && (
                          <>
                            <br />
                            Завершено:{" "}
                            {new Date(apartment.completedAtUtc).toLocaleDateString()}
                          </>
                        )}
                      </Card.Text>

                      <div className="d-flex gap-2 flex-wrap mt-auto">
                        {!apartment.isCompleted && (
                          <>
                            <Button
                              variant="primary"
                              size="sm"
                              onClick={(e) => {
                                e.preventDefault();
                                handleShowEditModal(apartment);
                              }}
                            >
                              Редактировать
                            </Button>

                            <Button
                              variant="secondary"
                              size="sm"
                              disabled={actionLoadingId === apartment.id}
                              onClick={(e) => {
                                e.preventDefault();
                                handleCompleteApartment(apartment.id);
                              }}
                            >
                              Завершить
                            </Button>
                          </>
                        )}

                        {apartment.isCompleted && (
                          <Button
                            variant="outline-secondary"
                            size="sm"
                            disabled={actionLoadingId === apartment.id}
                            onClick={(e) => {
                              e.preventDefault();
                              handleReopenApartment(apartment.id);
                            }}
                          >
                            Вернуть в активные
                          </Button>
                        )}

                        <Button
                          variant="danger"
                          size="sm"
                          onClick={(e) => {
                            e.preventDefault();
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
            <p>
              {isCompletedView
                ? "У вас пока нет завершённых объявлений."
                : "У вас пока нет активных квартир."}
            </p>
          )}
        </Row>
      )}

      <Modal
        show={showEditModal}
        onHide={closeEditModal}
        centered
        dialogClassName="compact-modal"
      >
        <Modal.Header closeButton>
          <Modal.Title>Редактировать квартиру</Modal.Title>
        </Modal.Header>
        <Modal.Body>
          {editError && <Alert variant="danger">{editError}</Alert>}
          {statusError && <Alert variant="danger">{statusError}</Alert>}
          {regionsError && <Alert variant="danger">{regionsError}</Alert>}

          <Form onSubmit={handleEditSubmit}>
            <Form.Group className="mb-3" controlId="editRegionId">
              <Form.Label>Регион *</Form.Label>
              <Form.Select
                name="regionId"
                value={editFormData.regionId}
                onChange={handleEditInputChange}
                required
              >
                <option value="">Выберите регион</option>
                {regions.map((region) => (
                  <option key={region.id} value={region.id}>
                    {region.name}
                  </option>
                ))}
              </Form.Select>
            </Form.Group>

            <Form.Group className="mb-3" controlId="editAddress">
              <Form.Label>Адрес *</Form.Label>
              <Form.Control
                type="text"
                name="address"
                value={editFormData.address}
                onChange={handleEditInputChange}
                placeholder="Например: Челябинск, Университетская набережная, 103"
                maxLength={120}
                required
              />
              <Form.Text className="text-muted">
                Формат: Город, улица, дом
              </Form.Text>
            </Form.Group>

            <Row>
              <Col md={6}>
                <Form.Group className="mb-3" controlId="editRooms">
                  <Form.Label>Количество комнат *</Form.Label>
                  <Form.Control
                    type="number"
                    name="rooms"
                    value={editFormData.rooms}
                    onChange={handleEditInputChange}
                    min="1"
                    required
                  />
                </Form.Group>
              </Col>

              <Col md={6}>
                <Form.Group className="mb-3" controlId="editFloor">
                  <Form.Label>Этаж *</Form.Label>
                  <Form.Control
                    type="number"
                    name="floor"
                    value={editFormData.floor}
                    onChange={handleEditInputChange}
                    min="0"
                    required
                  />
                </Form.Group>
              </Col>
            </Row>

            <Row>
              <Col md={6}>
                <Form.Group className="mb-3" controlId="editArea">
                  <Form.Label>Площадь (м²) *</Form.Label>
                  <Form.Control
                    type="number"
                    step="0.1"
                    name="area"
                    value={editFormData.area}
                    onChange={handleEditInputChange}
                    min="0"
                    required
                  />
                </Form.Group>
              </Col>

              <Col md={6}>
                <Form.Group className="mb-3" controlId="editPrice">
                  <Form.Label>Цена (₽) *</Form.Label>
                  <Form.Control
                    type="number"
                    step="0.01"
                    name="price"
                    value={editFormData.price}
                    onChange={handleEditInputChange}
                    min="1"
                    required
                  />
                </Form.Group>
              </Col>
            </Row>

            <Form.Group className="mb-3" controlId="editHousingType">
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
                    {type.replace("_", " ")}
                  </option>
                ))}
              </Form.Select>
            </Form.Group>

            <Form.Group className="mb-3" controlId="editDescription">
              <Form.Label>Описание</Form.Label>
              <Form.Control
                as="textarea"
                rows={3}
                name="description"
                value={editFormData.description}
                onChange={handleEditInputChange}
                placeholder="Введите описание"
              />
            </Form.Group>

            <Form.Group className="mb-3" controlId="editStatusId">
              <Form.Label>Статус видимости *</Form.Label>
              <Form.Select
                name="statusId"
                value={editFormData.statusId}
                onChange={handleEditInputChange}
                required
              >
                <option value="">Выберите статус</option>
                {statuses.map((status) => (
                  <option key={status.id} value={status.id}>
                    {status.name}
                  </option>
                ))}
              </Form.Select>
            </Form.Group>

            <Form.Group className="mb-4" controlId="editPhoto">
              <Form.Label>Фотография</Form.Label>
              <Form.Control
                type="file"
                onChange={handleEditFileChange}
                accept="image/*"
              />
            </Form.Group>

            <div className="modal-actions">
              <Button
                variant="primary"
                type="submit"
                disabled={statuses.length === 0 || regions.length === 0}
              >
                Сохранить
              </Button>
              <Button variant="outline-secondary" onClick={closeEditModal}>
                Отмена
              </Button>
            </div>
          </Form>
        </Modal.Body>
      </Modal>

      <Modal
        show={showAddModal}
        onHide={closeAddModal}
        centered
        dialogClassName="compact-modal"
      >
        <Modal.Header closeButton>
          <Modal.Title>Добавить квартиру</Modal.Title>
        </Modal.Header>
        <Modal.Body>
          {addError && <Alert variant="danger">{addError}</Alert>}
          {statusError && <Alert variant="danger">{statusError}</Alert>}
          {regionsError && <Alert variant="danger">{regionsError}</Alert>}

          <Form onSubmit={handleAddSubmit}>
            <Form.Group className="mb-3" controlId="addRegionId">
              <Form.Label>Регион *</Form.Label>
              <Form.Select
                name="regionId"
                value={addFormData.regionId}
                onChange={handleAddInputChange}
                required
              >
                <option value="">Выберите регион</option>
                {regions.map((region) => (
                  <option key={region.id} value={region.id}>
                    {region.name}
                  </option>
                ))}
              </Form.Select>
            </Form.Group>

            <Form.Group className="mb-3" controlId="addAddress">
              <Form.Label>Адрес *</Form.Label>
              <Form.Control
                type="text"
                name="address"
                value={addFormData.address}
                onChange={handleAddInputChange}
                placeholder="Например: Челябинск, Университетская набережная, 103"
                maxLength={120}
                required
              />
              <Form.Text className="text-muted">
                Формат: Город, улица, дом
              </Form.Text>
            </Form.Group>

            <Row>
              <Col md={6}>
                <Form.Group className="mb-3" controlId="addRooms">
                  <Form.Label>Количество комнат *</Form.Label>
                  <Form.Control
                    type="number"
                    name="rooms"
                    value={addFormData.rooms}
                    onChange={handleAddInputChange}
                    min="1"
                    required
                  />
                </Form.Group>
              </Col>

              <Col md={6}>
                <Form.Group className="mb-3" controlId="addFloor">
                  <Form.Label>Этаж *</Form.Label>
                  <Form.Control
                    type="number"
                    name="floor"
                    value={addFormData.floor}
                    onChange={handleAddInputChange}
                    min="0"
                    required
                  />
                </Form.Group>
              </Col>
            </Row>

            <Row>
              <Col md={6}>
                <Form.Group className="mb-3" controlId="addArea">
                  <Form.Label>Площадь (м²) *</Form.Label>
                  <Form.Control
                    type="number"
                    step="0.1"
                    name="area"
                    value={addFormData.area}
                    onChange={handleAddInputChange}
                    min="0"
                    required
                  />
                </Form.Group>
              </Col>

              <Col md={6}>
                <Form.Group className="mb-3" controlId="addPrice">
                  <Form.Label>Цена (₽) *</Form.Label>
                  <Form.Control
                    type="number"
                    step="0.01"
                    name="price"
                    value={addFormData.price}
                    onChange={handleAddInputChange}
                    min="1"
                    required
                  />
                </Form.Group>
              </Col>
            </Row>

            <Form.Group className="mb-3" controlId="addHousingType">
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
                    {type.replace("_", " ")}
                  </option>
                ))}
              </Form.Select>
            </Form.Group>

            <Form.Group className="mb-3" controlId="addDescription">
              <Form.Label>Описание</Form.Label>
              <Form.Control
                as="textarea"
                rows={3}
                name="description"
                value={addFormData.description}
                onChange={handleAddInputChange}
                placeholder="Введите описание"
              />
            </Form.Group>

            <Form.Group className="mb-3" controlId="addStatusId">
              <Form.Label>Статус видимости *</Form.Label>
              <Form.Select
                name="statusId"
                value={addFormData.statusId}
                onChange={handleAddInputChange}
                required
              >
                <option value="">Выберите статус</option>
                {statuses.map((status) => (
                  <option key={status.id} value={status.id}>
                    {status.name}
                  </option>
                ))}
              </Form.Select>
            </Form.Group>

            <Form.Group className="mb-4" controlId="addPhoto">
              <Form.Label>Фотография</Form.Label>
              <Form.Control
                type="file"
                onChange={handleAddFileChange}
                accept="image/*"
              />
            </Form.Group>

            <div className="modal-actions">
              <Button
                variant="primary"
                type="submit"
                disabled={statuses.length === 0 || regions.length === 0}
              >
                Добавить
              </Button>
              <Button variant="outline-secondary" onClick={closeAddModal}>
                Отмена
              </Button>
            </div>
          </Form>
        </Modal.Body>
      </Modal>

      <Modal
        show={showDeleteModal}
        onHide={handleCloseDeleteModal}
        centered
        dialogClassName="delete-modal"
      >
        <Modal.Header closeButton>
          <Modal.Title>Удалить квартиру</Modal.Title>
        </Modal.Header>
        <Modal.Body>
          {deleteError && <Alert variant="danger">{deleteError}</Alert>}
          <p style={{ marginBottom: "10px" }}>
            Вы уверены, что хотите удалить квартиру по адресу:
          </p>
          <p style={{ fontWeight: 700, color: "#111827" }}>
            {apartmentToDelete?.address}
          </p>
          <p className="text-muted mb-0">Это действие нельзя отменить.</p>
        </Modal.Body>
        <Modal.Footer>
          <Button variant="outline-secondary" onClick={handleCloseDeleteModal}>
            Отмена
          </Button>
          <Button variant="danger" onClick={handleDeleteSubmit}>
            Удалить
          </Button>
        </Modal.Footer>
      </Modal>

      <style>{`
        .my-apartments-header {
          display: flex;
          align-items: center;
          justify-content: space-between;
          gap: 16px;
          margin-bottom: 24px;
          flex-wrap: wrap;
        }

        .apartments-switch {
          display: flex;
          gap: 10px;
          flex-wrap: wrap;
        }

        .switch-btn {
          border: none;
          border-radius: 999px;
          padding: 10px 18px;
          background: #e5e7eb;
          color: #1f2937;
          font-weight: 600;
          transition: all 0.2s ease;
        }

        .switch-btn.active {
          background: #414147;
          color: #fff;
        }

        .compact-modal .modal-dialog {
          max-width: 640px;
        }

        .delete-modal .modal-dialog {
          max-width: 460px;
        }

        .compact-modal .modal-content,
        .delete-modal .modal-content {
          border: none;
          border-radius: 18px;
          overflow: hidden;
          box-shadow: 0 20px 50px rgba(0, 0, 0, 0.15);
        }

        .compact-modal .modal-header,
        .delete-modal .modal-header {
          border-bottom: 1px solid #eef2f7;
          padding: 18px 22px 14px;
          background: #ffffff;
        }

        .compact-modal .modal-title,
        .delete-modal .modal-title {
          font-weight: 700;
          color: #1f2937;
        }

        .compact-modal .modal-body,
        .delete-modal .modal-body {
          padding: 20px 22px 22px;
          background: #ffffff;
          max-height: 75vh;
          overflow-y: auto;
        }

        .delete-modal .modal-footer {
          border-top: 1px solid #eef2f7;
          padding: 14px 22px 20px;
        }

        .modal-actions {
          display: flex;
          gap: 10px;
          flex-wrap: wrap;
        }

        .modal-actions .btn {
          min-width: 130px;
          border-radius: 10px;
          font-weight: 600;
          padding: 10px 16px;
        }

        .card-link {
          text-decoration: none;
          color: inherit;
        }

        .apartments-card {
          position: relative;
          border: none;
          border-radius: 16px;
          overflow: hidden;
          box-shadow: 0 8px 24px rgba(0, 0, 0, 0.08);
          transition: transform 0.2s ease, box-shadow 0.2s ease;
        }

        .apartments-card:hover {
          transform: translateY(-4px);
          box-shadow: 0 14px 30px rgba(0, 0, 0, 0.12);
        }

        .completed-card {
          filter: grayscale(100%);
          opacity: 0.92;
        }

        .completed-card::after {
          content: "";
          position: absolute;
          inset: 0;
          background: rgba(120, 120, 120, 0.12);
          pointer-events: none;
        }

        .completed-badge {
          position: absolute;
          top: 12px;
          left: 12px;
          z-index: 5;
          background: rgba(90, 90, 90, 0.96);
          color: white;
          font-size: 12px;
          font-weight: 700;
          padding: 6px 12px;
          border-radius: 14px;
          letter-spacing: 0.5px;
        }

        @media (max-width: 768px) {
          .compact-modal .modal-dialog,
          .delete-modal .modal-dialog {
            max-width: calc(100% - 20px);
            margin: 10px auto;
          }

          .compact-modal .modal-body,
          .delete-modal .modal-body {
            padding: 16px;
            max-height: 78vh;
          }

          .modal-actions {
            flex-direction: column;
          }

          .modal-actions .btn {
            width: 100%;
          }

          .my-apartments-header {
            align-items: flex-start;
            flex-direction: column;
          }
        }
      `}</style>
    </Container>
  );
};

export default MyApartments;