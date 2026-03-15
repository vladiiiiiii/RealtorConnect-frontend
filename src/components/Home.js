import React, { useContext, useState, useEffect, useMemo } from "react";
import {
  Button,
  Nav,
  Container,
  Modal,
  Form,
  Alert,
  Row,
  Col,
  InputGroup,
  Badge,
} from "react-bootstrap";
import { Link } from "react-router-dom";
import { AuthContext } from "../context/AuthContext";
import Apartments from "./Apartments";
import cityscape from "../assets/city-main.svg";
import axios from "axios";
import { API_BASE_URL } from "../services/api";
import { FaSearch, FaFilter, FaTimes } from "react-icons/fa";

const normalizeList = (x) => {
  if (!x) return [];
  if (Array.isArray(x)) return x;
  if (x.$values && Array.isArray(x.$values)) return x.$values;
  return [];
};

const emptyAddForm = {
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

const emptyFilterForm = {
  minPrice: "",
  maxPrice: "",
  address: "",
  area: "",
  rooms: "",
  floor: "",
  housingType: "",
  regionId: "",
};

const normalizeAddressInput = (value) => {
  if (!value) return "";
  return value.replace(/\s+/g, " ").replace(/\s*,\s*/g, ", ").trim();
};

const validateAddress = (address) => {
  const normalized = normalizeAddressInput(address);

  if (!normalized) return "Введите адрес";
  if (normalized.length < 8) return "Адрес слишком короткий";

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

const Home = () => {
  const { user } = useContext(AuthContext);

  const [showAddModal, setShowAddModal] = useState(false);
  const [addError, setAddError] = useState(null);
  const [addFormData, setAddFormData] = useState({ ...emptyAddForm });
  const [photo, setPhoto] = useState(null);
  const [refreshApartments, setRefreshApartments] = useState(false);

  const [statuses, setStatuses] = useState([]);
  const [statusError, setStatusError] = useState(null);

  const [regions, setRegions] = useState([]);
  const [regionsError, setRegionsError] = useState(null);

  const [showFilterModal, setShowFilterModal] = useState(false);
  const [filterError, setFilterError] = useState(null);
  const [filterFormData, setFilterFormData] = useState({ ...emptyFilterForm });
  const [filteredApartments, setFilteredApartments] = useState(null);

  const [allApartments, setAllApartments] = useState([]);
  const [searchValue, setSearchValue] = useState("");

  const housingTypes = useMemo(
    () => ["Новостройка", "Вторичное", "Нежилое_помещение"],
    []
  );

  useEffect(() => {
    const fetchInitialData = async () => {
      try {
        setStatusError(null);
        setRegionsError(null);

        const [statusesRes, regionsRes, apartmentsRes] = await Promise.all([
          axios.get(`${API_BASE_URL}/api/apartments/statuses`),
          axios.get(`${API_BASE_URL}/api/apartments/regions`),
          axios.get(`${API_BASE_URL}/api/apartments`),
        ]);

        const statusesData = normalizeList(statusesRes.data);
        const regionsData = normalizeList(regionsRes.data);
        const apartmentsData = normalizeList(apartmentsRes.data);

        if (!Array.isArray(statusesData) || statusesData.length === 0) {
          throw new Error("Statuses data is empty");
        }

        if (!Array.isArray(regionsData)) {
          throw new Error("Regions data is invalid");
        }

        setStatuses(statusesData);
        setRegions(regionsData);
        setAllApartments(apartmentsData);
      } catch (err) {
        console.error("Error fetching initial data:", err);
        setStatusError("Не удалось загрузить статусы. Попробуйте позже.");
        setRegionsError("Не удалось загрузить регионы. Попробуйте позже.");
        setStatuses([]);
        setRegions([]);
        setAllApartments([]);
      }
    };

    fetchInitialData();
  }, []);

  useEffect(() => {
    const fetchApartments = async () => {
      try {
        const response = await axios.get(`${API_BASE_URL}/api/apartments`);
        setAllApartments(normalizeList(response.data));
      } catch (err) {
        console.error("Error fetching apartments:", err);
      }
    };

    fetchApartments();
  }, [refreshApartments]);

  const handleShowAddModal = () => setShowAddModal(true);

  const handleCloseAddModal = () => {
    setShowAddModal(false);
    setAddError(null);
    setAddFormData({ ...emptyAddForm });
    setPhoto(null);
  };

  const handleShowFilterModal = () => setShowFilterModal(true);

  const handleCloseFilterModal = () => {
    setShowFilterModal(false);
    setFilterError(null);
    setFilterFormData({ ...emptyFilterForm });
  };

  const handleAddInputChange = (e) => {
    const { name, value } = e.target;

    setAddFormData((prev) => ({
      ...prev,
      [name]: name === "address" ? normalizeAddressInput(value) : value,
    }));
  };

  const handleFilterInputChange = (e) => {
    const { name, value } = e.target;

    setFilterFormData((prev) => ({
      ...prev,
      [name]: name === "address" ? normalizeAddressInput(value) : value,
    }));
  };

  const handleFileChange = (e) => {
    setPhoto(e.target.files?.[0] || null);
  };

  const handleAddSubmit = async (e) => {
    e.preventDefault();
    setAddError(null);

    if (
      !addFormData.address ||
      !addFormData.rooms ||
      !addFormData.area ||
      !addFormData.price ||
      !addFormData.housingType ||
      !addFormData.regionId
    ) {
      setAddError("Пожалуйста, заполните все обязательные поля, включая регион");
      return;
    }

    const addressError = validateAddress(addFormData.address);
    if (addressError) {
      setAddError(addressError);
      return;
    }

    if (parseInt(addFormData.rooms, 10) < 1) {
      setAddError("Количество комнат должно быть больше 0");
      return;
    }

    if (parseFloat(addFormData.area) < 0) {
      setAddError("Площадь не может быть меньше 0");
      return;
    }

    if (parseFloat(addFormData.price) <= 0) {
      setAddError("Цена должна быть больше 0");
      return;
    }

    if (addFormData.floor && parseInt(addFormData.floor, 10) < 0) {
      setAddError("Этаж не может быть меньше 0");
      return;
    }

    if (isNaN(parseInt(addFormData.statusId, 10))) {
      setAddError("Пожалуйста, выберите статус квартиры");
      return;
    }

    if (isNaN(parseInt(addFormData.regionId, 10))) {
      setAddError("Пожалуйста, выберите регион");
      return;
    }

    const token = localStorage.getItem("token");
    if (!token) {
      setAddError("Вы не авторизованы. Пожалуйста, войдите в систему.");
      return;
    }

    try {
      const apartment = {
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

      const response = await axios.post(
        `${API_BASE_URL}/api/apartments`,
        apartment,
        {
          headers: {
            Authorization: `Bearer ${token}`,
          },
        }
      );

      const newApartmentId = response.data?.id;

      if (photo && newApartmentId) {
        const formDataPhoto = new FormData();
        formDataPhoto.append("file", photo);

        await axios.post(
          `${API_BASE_URL}/api/apartments/${newApartmentId}/upload-photo`,
          formDataPhoto,
          {
            headers: {
              Authorization: `Bearer ${token}`,
              "Content-Type": "multipart/form-data",
            },
          }
        );
      }

      handleCloseAddModal();
      setRefreshApartments((prev) => !prev);
    } catch (err) {
      console.error("Error adding apartment:", err);
      setAddError(err.response?.data?.message || "Ошибка при добавлении квартиры");
    }
  };

  const handleFilterSubmit = async (e) => {
    e.preventDefault();
    setFilterError(null);

    if (filterFormData.minPrice && parseFloat(filterFormData.minPrice) <= 0) {
      setFilterError("Минимальная цена должна быть больше 0");
      return;
    }

    if (filterFormData.maxPrice && parseFloat(filterFormData.maxPrice) <= 0) {
      setFilterError("Максимальная цена должна быть больше 0");
      return;
    }

    if (
      filterFormData.minPrice &&
      filterFormData.maxPrice &&
      parseFloat(filterFormData.minPrice) > parseFloat(filterFormData.maxPrice)
    ) {
      setFilterError("Минимальная цена не может быть больше максимальной");
      return;
    }

    if (filterFormData.area && parseFloat(filterFormData.area) < 0) {
      setFilterError("Площадь не может быть меньше 0");
      return;
    }

    if (filterFormData.rooms && parseInt(filterFormData.rooms, 10) < 1) {
      setFilterError("Количество комнат должно быть больше 0");
      return;
    }

    if (filterFormData.floor && parseInt(filterFormData.floor, 10) < 0) {
      setFilterError("Этаж не может быть меньше 0");
      return;
    }

    try {
      const params = new URLSearchParams();

      if (filterFormData.minPrice) params.append("minPrice", filterFormData.minPrice);
      if (filterFormData.maxPrice) params.append("maxPrice", filterFormData.maxPrice);
      if (filterFormData.address) {
        params.append("address", normalizeAddressInput(filterFormData.address));
      }
      if (filterFormData.area) params.append("area", filterFormData.area);
      if (filterFormData.rooms) params.append("rooms", filterFormData.rooms);
      if (filterFormData.floor) params.append("floor", filterFormData.floor);
      if (filterFormData.housingType) params.append("housingType", filterFormData.housingType);
      if (filterFormData.regionId) params.append("regionId", filterFormData.regionId);

      const response = await axios.get(
        `${API_BASE_URL}/api/apartments/filter?${params.toString()}`
      );

      setFilteredApartments(normalizeList(response.data));
      handleCloseFilterModal();
    } catch (err) {
      console.error("Error filtering apartments:", err);
      setFilterError(err.response?.data?.message || "Ошибка при применении фильтров");
    }
  };

  const handleResetFilters = () => {
    setFilterFormData({ ...emptyFilterForm });
    setFilteredApartments(null);
    handleCloseFilterModal();
  };

  const apartmentsSource = useMemo(() => {
    return filteredApartments !== null ? filteredApartments : allApartments;
  }, [filteredApartments, allApartments]);

  const searchedApartments = useMemo(() => {
    const query = searchValue.trim().toLowerCase();
    const list = normalizeList(apartmentsSource);

    if (!query) return list;

    return list.filter((apartment) => {
      const address = String(apartment.address || "").toLowerCase();
      const region = String(apartment.region?.name || "").toLowerCase();
      const housingType = String(apartment.housingType || "")
        .replaceAll("_", " ")
        .toLowerCase();
      const rooms = String(apartment.rooms || "");
      const floor = String(apartment.floor || "");
      const status = String(apartment.status?.name || "").toLowerCase();

      return (
        address.includes(query) ||
        region.includes(query) ||
        housingType.includes(query) ||
        rooms.includes(query) ||
        floor.includes(query) ||
        status.includes(query)
      );
    });
  }, [apartmentsSource, searchValue]);

  return (
    <div>
      <div className="hero-section">
        <img src={cityscape} alt="Cityscape" className="hero-image" />
        <div className="hero-text">
          <div className="title-wrapper">
            <h1 className="title-realtor">R E A L T O R</h1>
            <h1 className="title-connect">C O N N E C T</h1>
          </div>
          <p>Размещай, продавай, взаимодействуй</p>
        </div>
      </div>

      <Container className="my-4">
        <Nav className="sub-nav">
          {user ? (
            user.role === "Admin" ? (
              <>
                <Nav.Link as={Link} to="/admin/realtors" className="sub-nav-link">
                  Риэлторы
                </Nav.Link>
                <Nav.Link as={Link} to="/admin/groups" className="sub-nav-link">
                  Группы
                </Nav.Link>
                <Nav.Link as={Link} to="/admin/join-requests" className="sub-nav-link">
                  Запросы на вступление
                </Nav.Link>
                <Nav.Link as={Link} to="/admin/apartments" className="sub-nav-link">
                  Квартиры
                </Nav.Link>
                <Nav.Link as={Link} to="/admin/reviews" className="sub-nav-link">
                  Отзывы
                </Nav.Link>
              </>
            ) : (
              <>
                <Nav.Link as={Link} to="/profile" className="sub-nav-link">
                  Профиль
                </Nav.Link>

                <Nav.Link as={Link} to="/my-apartments" className="sub-nav-link">
                  Мои квартиры
                </Nav.Link>

                {user.role === "Realtor" ? (
                  <>
                    <Nav.Link as={Link} to="/my-clients" className="sub-nav-link">
                      Мои клиенты
                    </Nav.Link>
                    <Nav.Link as={Link} to="/realtor/groups" className="sub-nav-link">
                      Группы
                    </Nav.Link>
                    {user.groupId && (
                      <Nav.Link
                        as={Link}
                        to="/realtor/group-apartments"
                        className="sub-nav-link"
                      >
                        Квартиры группы
                      </Nav.Link>
                    )}
                  </>
                ) : (
                  <>
                    <Nav.Link as={Link} to="/favorites" className="sub-nav-link">
                      Избранное
                    </Nav.Link>

                    <Nav.Link
                      as={Link}
                      to="/viewed-apartments"
                      className="sub-nav-link"
                    >
                      Просмотренные
                    </Nav.Link>

                    <Nav.Link
                      as={Button}
                      onClick={handleShowAddModal}
                      className="sub-nav-link"
                    >
                      Добавить квартиру
                    </Nav.Link>
                  </>
                )}
              </>
            )
          ) : null}
        </Nav>
      </Container>

      <Modal
        show={showAddModal}
        onHide={handleCloseAddModal}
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
            <Form.Group className="mb-3" controlId="formRegionId">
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

            <Form.Group className="mb-3" controlId="formAddress">
              <Form.Label>Адрес *</Form.Label>
              <Form.Control
                type="text"
                name="address"
                value={addFormData.address}
                onChange={handleAddInputChange}
                placeholder="Например: Челябинск, Университетская набережная, 99"
                maxLength={120}
                required
              />
              <Form.Text className="text-muted">
                Формат: Город, улица, дом
              </Form.Text>
            </Form.Group>

            <Row>
              <Col md={6}>
                <Form.Group className="mb-3" controlId="formRooms">
                  <Form.Label>Количество комнат *</Form.Label>
                  <Form.Control
                    type="number"
                    name="rooms"
                    value={addFormData.rooms}
                    onChange={handleAddInputChange}
                    placeholder="Например: 2"
                    min="1"
                    required
                  />
                </Form.Group>
              </Col>

              <Col md={6}>
                <Form.Group className="mb-3" controlId="formFloor">
                  <Form.Label>Этаж *</Form.Label>
                  <Form.Control
                    type="number"
                    name="floor"
                    value={addFormData.floor}
                    onChange={handleAddInputChange}
                    placeholder="Например: 5"
                    min="0"
                    required
                  />
                </Form.Group>
              </Col>
            </Row>

            <Row>
              <Col md={6}>
                <Form.Group className="mb-3" controlId="formArea">
                  <Form.Label>Площадь (м²) *</Form.Label>
                  <Form.Control
                    type="number"
                    step="0.1"
                    name="area"
                    value={addFormData.area}
                    onChange={handleAddInputChange}
                    placeholder="Например: 56.4"
                    min="0"
                    required
                  />
                </Form.Group>
              </Col>

              <Col md={6}>
                <Form.Group className="mb-3" controlId="formPrice">
                  <Form.Label>Цена (₽) *</Form.Label>
                  <Form.Control
                    type="number"
                    step="0.01"
                    name="price"
                    value={addFormData.price}
                    onChange={handleAddInputChange}
                    placeholder="Например: 4500000"
                    min="1"
                    required
                  />
                </Form.Group>
              </Col>
            </Row>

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
                    {type.replace("_", " ")}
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
                placeholder="Введите описание квартиры"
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

            <Form.Group className="mb-4" controlId="formPhoto">
              <Form.Label>Фотография</Form.Label>
              <Form.Control
                type="file"
                name="photo"
                onChange={handleFileChange}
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
              <Button variant="outline-secondary" onClick={handleCloseAddModal}>
                Отмена
              </Button>
            </div>
          </Form>
        </Modal.Body>
      </Modal>

      <Modal
        show={showFilterModal}
        onHide={handleCloseFilterModal}
        centered
        dialogClassName="filter-modal"
      >
        <Modal.Header closeButton>
          <Modal.Title>Фильтры</Modal.Title>
        </Modal.Header>
        <Modal.Body>
          {filterError && <Alert variant="danger">{filterError}</Alert>}
          {regionsError && <Alert variant="danger">{regionsError}</Alert>}

          <Form onSubmit={handleFilterSubmit}>
            <Form.Group className="mb-3" controlId="formRegionFilter">
              <Form.Label>Регион</Form.Label>
              <Form.Select
                name="regionId"
                value={filterFormData.regionId}
                onChange={handleFilterInputChange}
              >
                <option value="">Все регионы</option>
                {regions.map((region) => (
                  <option key={region.id} value={region.id}>
                    {region.name}
                  </option>
                ))}
              </Form.Select>
            </Form.Group>

            <Row>
              <Col md={6}>
                <Form.Group className="mb-3" controlId="formMinPrice">
                  <Form.Label>Минимальная цена (₽)</Form.Label>
                  <Form.Control
                    type="number"
                    step="0.01"
                    name="minPrice"
                    value={filterFormData.minPrice}
                    onChange={handleFilterInputChange}
                    placeholder="От"
                    min="1"
                  />
                </Form.Group>
              </Col>

              <Col md={6}>
                <Form.Group className="mb-3" controlId="formMaxPrice">
                  <Form.Label>Максимальная цена (₽)</Form.Label>
                  <Form.Control
                    type="number"
                    step="0.01"
                    name="maxPrice"
                    value={filterFormData.maxPrice}
                    onChange={handleFilterInputChange}
                    placeholder="До"
                    min="1"
                  />
                </Form.Group>
              </Col>
            </Row>

            <Form.Group className="mb-3" controlId="formAddressFilter">
              <Form.Label>Адрес</Form.Label>
              <Form.Control
                type="text"
                name="address"
                value={filterFormData.address}
                onChange={handleFilterInputChange}
                placeholder="Например: Челябинск, Университетская"
              />
            </Form.Group>

            <Row>
              <Col md={4}>
                <Form.Group className="mb-3" controlId="formArea">
                  <Form.Label>Площадь (м²)</Form.Label>
                  <Form.Control
                    type="number"
                    step="0.1"
                    name="area"
                    value={filterFormData.area}
                    onChange={handleFilterInputChange}
                    placeholder="Площадь"
                    min="0"
                  />
                </Form.Group>
              </Col>

              <Col md={4}>
                <Form.Group className="mb-3" controlId="formRooms">
                  <Form.Label>Комнаты</Form.Label>
                  <Form.Control
                    type="number"
                    name="rooms"
                    value={filterFormData.rooms}
                    onChange={handleFilterInputChange}
                    placeholder="Комнаты"
                    min="1"
                  />
                </Form.Group>
              </Col>

              <Col md={4}>
                <Form.Group className="mb-3" controlId="formFloor">
                  <Form.Label>Этаж</Form.Label>
                  <Form.Control
                    type="number"
                    name="floor"
                    value={filterFormData.floor}
                    onChange={handleFilterInputChange}
                    placeholder="Этаж"
                    min="0"
                  />
                </Form.Group>
              </Col>
            </Row>

            <Form.Group className="mb-4" controlId="formHousingType">
              <Form.Label>Тип жилья</Form.Label>
              <Form.Select
                name="housingType"
                value={filterFormData.housingType}
                onChange={handleFilterInputChange}
              >
                <option value="">Все типы</option>
                {housingTypes.map((type) => (
                  <option key={type} value={type}>
                    {type.replace("_", " ")}
                  </option>
                ))}
              </Form.Select>
            </Form.Group>

            <div className="modal-actions">
              <Button variant="primary" type="submit">
                Применить
              </Button>
              <Button variant="outline-secondary" onClick={handleResetFilters}>
                Сбросить
              </Button>
            </div>
          </Form>
        </Modal.Body>
      </Modal>

      <div id="apartments-section">
        <Container className="my-5">
          <div className="apartments-panel">
            <div className="apartments-panel-left">
              <h1 className="apartments-heading">Доступные квартиры</h1>
              <div className="apartments-subinfo">
                <span className="results-pill">
                  Найдено: <strong>{searchedApartments.length}</strong>
                </span>

                {filteredApartments !== null && (
                  <Badge bg="primary" pill className="active-filter-badge">
                    Фильтры применены
                  </Badge>
                )}
              </div>
            </div>

            <div className="apartments-panel-right">
              <div className="search-row">
                <InputGroup className="search-group">
                  <InputGroup.Text className="search-icon-box">
                    <FaSearch />
                  </InputGroup.Text>

                  <Form.Control
                    value={searchValue}
                    onChange={(e) => setSearchValue(e.target.value)}
                    placeholder="Адрес, регион, тип жилья, комнаты, этаж..."
                    className="apartments-search-input"
                  />

                  {searchValue && (
                    <Button
                      type="button"
                      variant="outline-secondary"
                      className="search-clear-btn"
                      onClick={() => setSearchValue("")}
                    >
                      <FaTimes />
                    </Button>
                  )}
                </InputGroup>

                <Button
                  type="button"
                  className="pretty-filter-btn"
                  onClick={handleShowFilterModal}
                >
                  <FaFilter className="me-2" />
                  Фильтры
                </Button>

                {(filteredApartments !== null || searchValue) && (
                  <Button
                    type="button"
                    variant="outline-secondary"
                    className="pretty-reset-btn"
                    onClick={() => {
                      setSearchValue("");
                      setFilteredApartments(null);
                      setFilterFormData({ ...emptyFilterForm });
                    }}
                  >
                    Сбросить
                  </Button>
                )}
              </div>
            </div>
          </div>

          <Apartments
            refresh={refreshApartments}
            filteredApartments={searchedApartments}
          />
        </Container>
      </div>
    </div>
  );
};

export default Home;