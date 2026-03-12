import React, { useContext, useState, useEffect } from "react";
import { Button, Nav, Container, Modal, Form, Alert } from "react-bootstrap";
import { Link } from "react-router-dom";
import { AuthContext } from "../context/AuthContext";
import Apartments from "./Apartments";
import cityscape from "../assets/city-main.svg";
import axios from "axios";

const Home = () => {
  const { user } = useContext(AuthContext);

  const [showAddModal, setShowAddModal] = useState(false);
  const [addError, setAddError] = useState(null);
  const [addFormData, setAddFormData] = useState({
    address: "",
    rooms: "",
    area: "",
    price: "",
    description: "",
    statusId: "1",
    floor: "",
    housingType: "Новостройка",
    regionId: "",
  });
  const [photo, setPhoto] = useState(null);
  const [refreshApartments, setRefreshApartments] = useState(false);

  const [statuses, setStatuses] = useState([]);
  const [statusError, setStatusError] = useState(null);

  const [regions, setRegions] = useState([]);
  const [regionsError, setRegionsError] = useState(null);

  const [showFilterModal, setShowFilterModal] = useState(false);
  const [filterError, setFilterError] = useState(null);
  const [filterFormData, setFilterFormData] = useState({
    minPrice: "",
    maxPrice: "",
    address: "",
    area: "",
    rooms: "",
    floor: "",
    housingType: "",
    regionId: "",
  });
  const [filteredApartments, setFilteredApartments] = useState(null);

  const housingTypes = ["Новостройка", "Вторичное", "Нежилое_помещение"];

  useEffect(() => {
    const fetchInitialData = async () => {
      try {
        const [statusesRes, regionsRes] = await Promise.all([
          axios.get("http://localhost:5000/api/apartments/statuses"),
          axios.get("http://localhost:5000/api/apartments/regions"),
        ]);

        if (Array.isArray(statusesRes.data) && statusesRes.data.length > 0) {
          setStatuses(statusesRes.data);
        } else {
          throw new Error("Statuses data is not an array or is empty");
        }

        const regionsData = regionsRes.data?.$values || regionsRes.data || [];
        if (Array.isArray(regionsData)) {
          setRegions(regionsData);
        } else {
          throw new Error("Regions data is not an array");
        }
      } catch (err) {
        console.error("Error fetching initial data:", err);
        setStatusError("Не удалось загрузить статусы. Попробуйте позже.");
        setRegionsError("Не удалось загрузить регионы. Попробуйте позже.");
        setStatuses([]);
        setRegions([]);
      }
    };

    fetchInitialData();
  }, []);

  const handleShowAddModal = () => setShowAddModal(true);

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
      floor: "",
      housingType: "Новостройка",
      regionId: "",
    });
    setPhoto(null);
  };

  const handleShowFilterModal = () => setShowFilterModal(true);

  const handleCloseFilterModal = () => {
    setShowFilterModal(false);
    setFilterError(null);
    setFilterFormData({
      minPrice: "",
      maxPrice: "",
      address: "",
      area: "",
      rooms: "",
      floor: "",
      housingType: "",
      regionId: "",
    });
  };

  const handleAddInputChange = (e) => {
    const { name, value } = e.target;
    setAddFormData({ ...addFormData, [name]: value });
  };

  const handleFilterInputChange = (e) => {
    const { name, value } = e.target;
    setFilterFormData({ ...filterFormData, [name]: value });
  };

  const handleFileChange = (e) => {
    setPhoto(e.target.files[0]);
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
        address: addFormData.address,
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
        "http://localhost:5000/api/apartments",
        apartment,
        {
          headers: {
            Authorization: `Bearer ${token}`,
          },
        }
      );

      const newApartmentId = response.data.id;

      if (photo) {
        const formDataPhoto = new FormData();
        formDataPhoto.append("file", photo);

        await axios.post(
          `http://localhost:5000/api/apartments/${newApartmentId}/upload-photo`,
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
      if (filterFormData.address) params.append("address", filterFormData.address);
      if (filterFormData.area) params.append("area", filterFormData.area);
      if (filterFormData.rooms) params.append("rooms", filterFormData.rooms);
      if (filterFormData.floor) params.append("floor", filterFormData.floor);
      if (filterFormData.housingType) params.append("housingType", filterFormData.housingType);
      if (filterFormData.regionId) params.append("regionId", filterFormData.regionId);

      const response = await axios.get(
        `http://localhost:5000/api/apartments/filter?${params.toString()}`
      );

      setFilteredApartments(response.data.$values || response.data);
      handleCloseFilterModal();
    } catch (err) {
      console.error("Error filtering apartments:", err);
      setFilterError(err.response?.data?.message || "Ошибка при применении фильтров");
    }
  };

  const handleResetFilters = () => {
    setFilterFormData({
      minPrice: "",
      maxPrice: "",
      address: "",
      area: "",
      rooms: "",
      floor: "",
      housingType: "",
      regionId: "",
    });
    setFilteredApartments(null);
    handleCloseFilterModal();
  };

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
                <Nav.Link as={Button} onClick={handleShowFilterModal} className="sub-nav-link">
                  Фильтры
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

                <Nav.Link as={Button} onClick={handleShowFilterModal} className="sub-nav-link">
                  Фильтры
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
          ) : (
            <Nav.Link as={Button} onClick={handleShowFilterModal} className="sub-nav-link">
              Фильтры
            </Nav.Link>
          )}
        </Nav>
      </Container>

      <Modal show={showAddModal} onHide={handleCloseAddModal}>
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
                onChange={handleFileChange}
                accept="image/*"
              />
            </Form.Group>

            <Button
              variant="primary"
              type="submit"
              disabled={statuses.length === 0 || regions.length === 0}
            >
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
                placeholder="Введите часть адреса"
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
                    {type.replace("_", " ")}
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

      <div id="apartments-section">
        <Container className="my-5">
          <h1 className="mb-4" style={{ textAlign: "center" }}>
            Доступные квартиры
          </h1>
          <Apartments
            refresh={refreshApartments}
            filteredApartments={filteredApartments}
          />
        </Container>
      </div>
    </div>
  );
};

export default Home;