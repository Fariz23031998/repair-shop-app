import React, { useState, useEffect } from 'react';
import { Plus, Printer, X, Save, Eye, MoreVertical, Trash2, Edit, Users } from 'lucide-react';

// API Base URL - change this to your server address
const API_URL = window.APP_CONFIG?.API_URL || 'http://192.168.0.224/api';
console.log(API_URL)

const RepairShopApp = () => {
  const [activeTab, setActiveTab] = useState('add');
  const [customers, setCustomers] = useState([]);
  const [items, setItems] = useState([]);
  const [repairs, setRepairs] = useState([]);
  const [users, setUsers] = useState([]); // 👈 NEW
  
  // Form state
  const [formData, setFormData] = useState({
    customerName: '',
    customerPhone: '',
    problem: '',
    itemName: '',
    acceptedBy: '' // 👈 NEW FIELD: Принял
  });
  
  // Edit states
  const [editingRepair, setEditingRepair] = useState(null);
  const [editRepairData, setEditRepairData] = useState({
    problem: '',
    itemName: ''
  });
  
  const [editingCustomer, setEditingCustomer] = useState(null);
  const [editCustomerData, setEditCustomerData] = useState({
    name: '',
    phone: ''
  });
  
  const [selectedCustomerId, setSelectedCustomerId] = useState(null);
  const [showPrintDialog, setShowPrintDialog] = useState(false);
  const [showCustomerSelect, setShowCustomerSelect] = useState(false);
  const [showEditRepairDialog, setShowEditRepairDialog] = useState(false);
  const [showEditCustomerDialog, setShowEditCustomerDialog] = useState(false);
  const [printCopies, setPrintCopies] = useState(1);
  const [customerRepairs, setCustomerRepairs] = useState([]);
  const [loading, setLoading] = useState(false);
  const [printingRepair, setPrintingRepair] = useState(null);
  const [transferredRepairs, setTransferredRepairs] = useState([]);
  const [searchTransferred, setSearchTransferred] = useState('');
  const [showCustomerDropdown, setShowCustomerDropdown] = useState(false);

  useEffect(() => {
    if (activeTab === 'transferred') loadTransferredRepairs();
  }, [activeTab, searchTransferred]);

  const loadTransferredRepairs = async () => {
    setLoading(true);
    try {
      const response = await fetch(`${API_URL}/repairs/transferred?search=${encodeURIComponent(searchTransferred)}`);
      const data = await response.json();
      setTransferredRepairs(data);
    } catch (error) {
      console.error('Error loading transferred repairs:', error);
    } finally {
      setLoading(false);
    }
  };

  // Load data from API
  useEffect(() => {
    loadCustomers();
    loadItems();
    loadRepairs();
    loadUsers(); // 👈 NEW
  }, []);

  const loadCustomers = async () => {
    try {
      const response = await fetch(`${API_URL}/customers`);
      const data = await response.json();
      setCustomers(data);
    } catch (error) {
      console.error('Error loading customers:', error);
    }
  };

  const loadItems = async () => {
    try {
      const response = await fetch(`${API_URL}/items`);
      const data = await response.json();
      setItems(data);
    } catch (error) {
      console.error('Error loading items:', error);
    }
  };

  const loadRepairs = async () => {
    try {
      const response = await fetch(`${API_URL}/repairs`);
      const data = await response.json();
      setRepairs(data);
    } catch (error) {
      console.error('Error loading repairs:', error);
    }
  };

    // 👇 NEW FUNCTION to load users
  const loadUsers = async () => {
    try {
      const response = await fetch(`${API_URL}/users`);
      const data = await response.json();
      setUsers(data);
    } catch (error) {
      console.error('Error loading users:', error);
    }
  };

  const handleInputChange = (field, value) => {
    setFormData(prev => ({ ...prev, [field]: value }));
  };

  const handleCustomerSelect = (customer) => {
    setFormData(prev => ({
      ...prev,
      customerName: customer.name,
      customerPhone: customer.phone
    }));
    setShowCustomerSelect(false);
  };

  const handleSave = async () => {
    if (!formData.customerName || !formData.customerPhone || !formData.problem || !formData.itemName) {
      alert('Пожалуйста, заполните все поля');
      return;
    }

    setLoading(true);
    try {
      const response = await fetch(`${API_URL}/repairs`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(formData)
      });

      if (response.ok) {
        alert('Элемент успешно сохранен!');
        handleClear();
        loadCustomers();
        loadItems();
        loadRepairs();
      } else {
        alert('Ошибка сохранения элемента');
      }
    } catch (error) {
      console.error('Error saving:', error);
      alert('Ошибка подключения к серверу. Проверьте подключение.');
    } finally {
      setLoading(false);
    }
  };

  const handleClear = () => {
    setFormData({
      customerName: '',
      customerPhone: '',
      problem: '',
      itemName: '',
      acceptedBy: '' // 👈 reset new field
    });
  };

  const handlePrint = () => {
    if (!formData.customerName || !formData.customerPhone || !formData.problem || !formData.itemName) {
      alert('Пожалуйста, заполните все поля перед печатью');
      return;
    }
    setShowPrintDialog(true);
  };

  const executePrint = async () => {
    setLoading(true);
    try {
      const response = await fetch(`${API_URL}/print`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          customerName: formData.customerName,
          customerPhone: formData.customerPhone,
          itemName: formData.itemName,
          problem: formData.problem,
          copies: printCopies
        })
      });

      const result = await response.json();
      
      if (response.ok) {
        console.log(`Успешно отправлено ${printCopies} этикеток на принтер`);
      } else {
        alert(`Ошибка печати: ${result.error || result.detail}`);
      }
    } catch (error) {
      console.error('Error printing:', error);
      alert('Ошибка подключения к серверу. Проверьте подключение.');
    } finally {
      setLoading(false);
      setShowPrintDialog(false);
      setPrintCopies(1);
    }
  };

  const printRepairLabel = async (repair) => {
    setPrintingRepair(repair.id);
    try {
      const response = await fetch(`${API_URL}/print`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          customerName: repair.customer_name,
          customerPhone: repair.customer_phone,
          itemName: repair.item_name,
          problem: repair.problem,
          date: repair.date,
          copies: 1
        })
      });

      const result = await response.json();
      
      if (response.ok) {
        console.log('Label sent to printer successfully');
      } else {
        alert(`Ошибка печати: ${result.error || result.detail}`);
      }
    } catch (error) {
      console.error('Error printing:', error);
      alert('Ошибка подключения к серверу. Проверьте подключение.');
    } finally {
      setPrintingRepair(null);
    }
  };

  const transferRepair = async (repairId) => {
    if (!window.confirm('Отметить как переданный?')) return;
    setLoading(true);

    try {
      const response = await fetch(`${API_URL}/repairs/${repairId}/transfer`, {
        method: 'PUT'
      });

      if (response.ok) {
        // ✅ instantly remove it from customerRepairs list
        setCustomerRepairs(prev => prev.filter(r => r.id !== repairId));

        alert('Отмечено как переданное');
      } else {
        alert('Ошибка при передаче');
      }
    } catch (error) {
      alert('Ошибка подключения к серверу');
    } finally {
      setLoading(false);
    }
  };



  const openEditRepairDialog = (repair) => {
    setEditingRepair(repair);
    setEditRepairData({
      problem: repair.problem,
      itemName: repair.item_name,
      acceptedBy: repair.accepted_by || '' // 👈 add this
    });
    setShowEditRepairDialog(true);
  };


  const saveRepairEdit = async () => {
    if (!editRepairData.problem || !editRepairData.itemName) {
      alert('Пожалуйста, заполните все поля')
    }

    setLoading(true);
    try {
      const response = await fetch(`${API_URL}/repairs/${editingRepair.id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          problem: editRepairData.problem,
          itemName: editRepairData.itemName,
          acceptedBy: editRepairData.acceptedBy // 👈 include this
        })
      });

      if (response.ok) {
        alert('Элемент успешно обновлен!');
        setShowEditRepairDialog(false);
        loadCustomerRepairs(selectedCustomerId);
        loadRepairs();
        loadItems();
      } else {
        alert('Ошибка обновления Элемента');
      }
    } catch (error) {
      console.error('Error updating:', error);
      alert('Ошибка подключения к серверу. Проверьте подключение.');
    } finally {
      setLoading(false);
    }
  };

  const openEditCustomerDialog = (customer) => {
    setEditingCustomer(customer);
    setEditCustomerData({
      name: customer.name,
      phone: customer.phone
    });
    setShowEditCustomerDialog(true);
  };

  const saveCustomerEdit = async () => {
    if (!editCustomerData.name || !editCustomerData.phone) {
      alert('Пожалуйста, заполните все поля');
      return;
    }

    setLoading(true);
    try {
      const response = await fetch(`${API_URL}/customers/${editingCustomer.id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(editCustomerData)
      });

      if (response.ok) {
        alert('Клиент успешно обновлен!');
        setShowEditCustomerDialog(false);
        loadCustomers();
        if (selectedCustomerId === editingCustomer.id) {
          loadCustomerRepairs(selectedCustomerId);
        }
      } else {
        alert('Ошибка обновления клиента');
      }
    } catch (error) {
      console.error('Error updating:', error);
      alert('Ошибка подключения к серверу. Проверьте подключение.');
    } finally {
      setLoading(false);
    }
  };

  const deleteCustomer = async (customerId) => {
    if (!window.confirm('Вы уверены, что хотите удалить этого клиента? Все его ремонтные работы также будут удалены.')) {
      return;
    }

    setLoading(true);
    try {
      const response = await fetch(`${API_URL}/customers/${customerId}`, {
        method: 'DELETE'
      });

      if (response.ok) {
        alert('Клиент успешно удален');
        loadCustomers();
        if (selectedCustomerId === customerId) {
          setSelectedCustomerId(null);
          setCustomerRepairs([]);
        }
      } else {
        alert('Ошибка при удалении клиента');
      }
    } catch (error) {
      console.error('Error deleting:', error);
      alert('Ошибка подключения к серверу. Проверьте подключение.');
    } finally {
      setLoading(false);
    }
  };

  const loadCustomerRepairs = async (customerId) => {
    try {
      const response = await fetch(`${API_URL}/repairs/customer/${customerId}`);
      const data = await response.json();
      setCustomerRepairs(data);
    } catch (error) {
      console.error('Ошибка загрузки ремонты клиентов:', error);
    }
  };

  const handleCustomerSelectChange = (customerId) => {
    setSelectedCustomerId(customerId);
    if (customerId) {
      loadCustomerRepairs(customerId);
    } else {
      setCustomerRepairs([]);
    }
  };

  return (
    <div style={{ maxWidth: '800px', margin: '0 auto', padding: '20px', fontFamily: 'system-ui, -apple-system, sans-serif' }}>
      {loading && (
        <div style={{
          position: 'fixed',
          top: '20px',
          right: '20px',
          background: '#3b82f6',
          color: 'white',
          padding: '10px 20px',
          borderRadius: '5px',
          zIndex: 1000
        }}>
          Обработка...
        </div>
      )}

      {/* Tabs */}
      <div style={{
        display: 'flex',
        gap: '10px',
        marginBottom: '0px',
        borderBottom: '2px solid #e5e7eb',
        flexWrap: 'nowrap',
        overflowX: 'auto'
      }}>
        <button
            onClick={() => setActiveTab('add')}
            style={{
              padding: '10px 20px',
              border: 'none',
              background: activeTab === 'add' ? '#3b82f6' : 'transparent',
              color: activeTab === 'add' ? 'white' : '#6b7280',
              cursor: 'pointer',
              borderRadius: '5px 5px 0 0',
              fontWeight: '600'
            }}
        >
          <Plus size={16} style={{display: 'inline', marginRight: '5px', verticalAlign: 'middle'}}/>
          Добавить
        </button>
        <button
            onClick={() => setActiveTab('view')}
            style={{
              padding: '10px 20px',
              border: 'none',
              background: activeTab === 'view' ? '#3b82f6' : 'transparent',
              color: activeTab === 'view' ? 'white' : '#6b7280',
              cursor: 'pointer',
              borderRadius: '5px 5px 0 0',
              fontWeight: '600'
            }}
        >
          <Eye size={16} style={{display: 'inline', marginRight: '5px', verticalAlign: 'middle'}}/>
          Просмотр
        </button>
        <button
            onClick={() => setActiveTab('customers')}
            style={{
              padding: '10px 20px',
              border: 'none',
              background: activeTab === 'customers' ? '#3b82f6' : 'transparent',
              color: activeTab === 'customers' ? 'white' : '#6b7280',
              cursor: 'pointer',
              borderRadius: '5px 5px 0 0',
              fontWeight: '600'
            }}
        >
          <Users size={16} style={{display: 'inline', marginRight: '5px', verticalAlign: 'middle'}}/>
          Клиенты
        </button>

        <button
            onClick={() => setActiveTab('transferred')}
            style={{
              padding: '10px 20px',
              border: 'none',
              background: activeTab === 'transferred' ? '#3b82f6' : 'transparent',
              color: activeTab === 'transferred' ? 'white' : '#6b7280',
              cursor: 'pointer',
              borderRadius: '5px 5px 0 0',
              fontWeight: '600'
            }}
        >
          <Eye size={16} style={{display: 'inline', marginRight: '5px', verticalAlign: 'middle'}}/>
          Переданные
        </button>

      </div>

      {/* Add Item Interface */}
      {activeTab === 'add' && (
          <div style={{
            background: 'white',
            padding: '30px',
            paddingTop: '15px',
            borderRadius: '8px',
            boxShadow: '0 1px 3px rgba(0,0,0,0.1)'
          }}>
            <div style={{marginBottom: '20px', position: 'relative'}}>
              <label style={{display: 'block', marginBottom: '5px', fontWeight: '600', color: '#374151'}}>
                Клиент
              </label>

              {/* Searchable text input */}
              <input
                  type="text"
                  placeholder="Введите имя клиента..."
                  value={formData.customerName}
                  onChange={(e) => {
                    const value = e.target.value;
                    handleInputChange('customerName', value);
                    // live filtering
                    const found = customers.find(c => c.name.toLowerCase() === value.toLowerCase());
                    if (found) handleInputChange('customerPhone', found.phone);
                    else handleInputChange('customerPhone', '');
                    setShowCustomerDropdown(true);
                  }}
                  onFocus={() => setShowCustomerDropdown(true)}
                  onBlur={() => setTimeout(() => setShowCustomerDropdown(false), 150)} // slight delay for click
                  style={{
                    width: '100%',
                    padding: '10px',
                    border: '1px solid #d1d5db',
                    borderRadius: '5px',
                    fontSize: '14px'
                  }}
              />

              {/* Dropdown list filtered by input */}
              {showCustomerDropdown && (
                  <div
                      style={{
                        position: 'absolute',
                        top: '100%',
                        left: 0,
                        right: 0,
                        background: 'white',
                        border: '1px solid #d1d5db',
                        borderRadius: '5px',
                        marginTop: '3px',
                        maxHeight: '150px',
                        overflowY: 'auto',
                        zIndex: 10
                      }}
                  >
                    {customers
                        .filter(c =>
                            c.name.toLowerCase().includes(formData.customerName.toLowerCase())
                        )
                        .map(c => (
                            <div
                                key={c.id}
                                onClick={() => {
                                  handleInputChange('customerName', c.name);
                                  handleInputChange('customerPhone', c.phone);
                                  setShowCustomerDropdown(false);
                                }}
                                style={{
                                  padding: '8px 10px',
                                  cursor: 'pointer',
                                  borderBottom: '1px solid #f3f4f6'
                                }}
                            >
                              {c.name} <span style={{color: '#9ca3af'}}>({c.phone})</span>
                            </div>
                        ))}

                    {/* Option for creating new */}
                    {customers.filter(c =>
                        c.name.toLowerCase().includes(formData.customerName.toLowerCase())
                    ).length === 0 && formData.customerName && (
                        <div
                            onClick={() => {
                              handleInputChange('customerName', formData.customerName);
                              handleInputChange('customerPhone', '');
                              setShowCustomerDropdown(false);
                            }}
                            style={{
                              padding: '8px 10px',
                              background: '#f9fafb',
                              color: '#2563eb',
                              cursor: 'pointer'
                            }}
                        >
                          ➕ Создать нового клиента: <strong>{formData.customerName}</strong>
                        </div>
                    )}
                  </div>
              )}
            </div>

            <div style={{marginBottom: '20px'}}>
              <label style={{display: 'block', marginBottom: '5px', fontWeight: '600', color: '#374151'}}>
                Номер телефона клиента
              </label>
              <input
                  type="tel"
                  list="customer-phones"
                  value={formData.customerPhone}
                  onChange={(e) => handleInputChange('customerPhone', e.target.value)}
                  style={{
                    width: '100%',
                    padding: '10px',
                    border: '1px solid #d1d5db',
                    borderRadius: '5px',
                    fontSize: '14px'
                  }}
                  placeholder="Введите номер телефона"
              />
              <datalist id="customer-phones">
                {customers.map(c => <option key={c.id} value={c.phone}/>)}
              </datalist>
            </div>

            <div style={{marginBottom: '20px'}}>
              <label style={{display: 'block', marginBottom: '5px', fontWeight: '600', color: '#374151'}}>
                Проблема
              </label>
              <textarea
                  value={formData.problem}
                  onChange={(e) => handleInputChange('problem', e.target.value)}
                  style={{
                    width: '100%',
                    padding: '10px',
                    border: '1px solid #d1d5db',
                    borderRadius: '5px',
                    fontSize: '14px',
                    minHeight: '80px'
                  }}
                  placeholder="Опишите проблему"
              />
            </div>

            <div style={{marginBottom: '30px'}}>
              <label style={{display: 'block', marginBottom: '5px', fontWeight: '600', color: '#374151'}}>
                Техника осталось у нас
              </label>
              <input
                  type="text"
                  list="item-names"
                  value={formData.itemName}
                  onChange={(e) => handleInputChange('itemName', e.target.value)}
                  style={{
                    width: '100%',
                    padding: '10px',
                    border: '1px solid #d1d5db',
                    borderRadius: '5px',
                    fontSize: '14px'
                  }}
                  placeholder="Введите элемент"
              />
              <datalist id="item-names">
                {items.map(i => <option key={i.id} value={i.name}/>)}
              </datalist>
            </div>


            {/* 👇 NEW DYNAMIC SELECT FIELD */}
            <div style={{marginBottom: '30px'}}>
              <label style={{display: 'block', marginBottom: '5px', fontWeight: '600', color: '#374151'}}>
                Принял
              </label>
              <select
                  value={formData.acceptedBy}
                  onChange={(e) => handleInputChange('acceptedBy', e.target.value)}
                  style={{
                    width: '100%',
                    padding: '10px',
                    border: '1px solid #d1d5db',
                    borderRadius: '5px',
                    fontSize: '14px'
                  }}
              >
                <option value="">-- Выберите пользователя --</option>
                {users.map(u => (
                    <option key={u.id} value={u.name}>{u.name}</option>
                ))}
              </select>
            </div>

            <div style={{display: 'flex', gap: '10px', flexWrap: 'wrap'}}>
              <button
                  onClick={handleSave}
                  disabled={loading}
                  style={{
                    flex: 1,
                    minWidth: '120px',
                    padding: '12px',
                    background: loading ? '#9ca3af' : '#10b981',
                    color: 'white',
                    border: 'none',
                    borderRadius: '5px',
                    cursor: loading ? 'not-allowed' : 'pointer',
                    fontWeight: '600',
                    fontSize: '14px'
                  }}
              >
                <Save size={16} style={{display: 'inline', marginRight: '5px', verticalAlign: 'middle'}}/>
                Сохранять
              </button>
              <button
                  onClick={handlePrint}
                  disabled={loading}
                  style={{
                    flex: 1,
                    minWidth: '120px',
                    padding: '12px',
                    background: loading ? '#9ca3af' : '#3b82f6',
                    color: 'white',
                    border: 'none',
                    borderRadius: '5px',
                    cursor: loading ? 'not-allowed' : 'pointer',
                    fontWeight: '600',
                    fontSize: '14px'
                  }}
              >
                <Printer size={16} style={{display: 'inline', marginRight: '5px', verticalAlign: 'middle'}}/>
                Печать
              </button>
              <button
                  onClick={handleClear}
                  disabled={loading}
                  style={{
                    flex: 1,
                    minWidth: '120px',
                    padding: '12px',
                    background: loading ? '#9ca3af' : '#ef4444',
                    color: 'white',
                    border: 'none',
                    borderRadius: '5px',
                    cursor: loading ? 'not-allowed' : 'pointer',
                    fontWeight: '600',
                    fontSize: '14px'
                  }}
              >
                <X size={16} style={{display: 'inline', marginRight: '5px', verticalAlign: 'middle'}}/>
                Очистить
              </button>
            </div>
          </div>
      )}

      {/* View Customer Items Interface */}
      {activeTab === 'view' && (
          <div style={{
            background: 'white',
            padding: '30px',
            paddingTop: '15px',
            borderRadius: '8px',
            boxShadow: '0 1px 3px rgba(0,0,0,0.1)'
          }}>
            <div style={{marginBottom: '20px'}}>
              <label style={{display: 'block', marginBottom: '5px', fontWeight: '600', color: '#374151'}}>
                Выбрать клиента
              </label>
              <select
                  value={selectedCustomerId || ''}
                  onChange={(e) => handleCustomerSelectChange(Number(e.target.value))}
                  style={{
                    width: '100%',
                    padding: '10px',
                    border: '1px solid #d1d5db',
                    borderRadius: '5px',
                    fontSize: '14px'
                  }}
              >
                <option value="">-- Выберите клиента --</option>
                {customers.map(c => (
                    <option key={c.id} value={c.id}>
                      {c.name} - {c.phone}
                    </option>
                ))}
              </select>
            </div>

            {selectedCustomerId && (
                <div>
                  <h3 style={{marginBottom: '15px', color: '#1f2937'}}>Техники клиентов</h3>
                  {customerRepairs.length === 0 ? (
                      <p style={{color: '#6b7280', fontStyle: 'italic'}}>Для этого клиента ничего не найдено.</p>
                  ) : (
                      <div style={{display: 'flex', flexDirection: 'column', gap: '15px'}}>
                        {customerRepairs.map(repair => (
                            <div
                                key={repair.id}
                                style={{
                                  padding: '15px',
                                  border: '1px solid #e5e7eb',
                                  borderRadius: '5px',
                                  background: '#f9fafb'
                                }}
                            >
                              <div style={{marginBottom: '8px'}}>
                                <strong style={{color: '#374151'}}>Техника:</strong>{' '}
                                <span style={{color: '#1f2937'}}>{repair.item_name}</span>
                              </div>
                              <div style={{marginBottom: '8px'}}>
                                <strong style={{color: '#374151'}}>Проблема:</strong>{' '}
                                <span style={{color: '#1f2937'}}>{repair.problem}</span>
                              </div>
                              <div style={{marginBottom: '12px'}}>
                                <strong style={{color: '#374151'}}>Дата:</strong>{' '}
                                <span style={{color: '#6b7280'}}>{new Date(repair.date).toLocaleString()}</span>
                      </div>

                      {/* 👇 ADD THIS BLOCK */}
                      <div style={{ marginBottom: '12px' }}>
                          <strong style={{ color: '#374151' }}>Принял:</strong>{' '}
                          <span style={{ color: '#1f2937' }}>{repair.accepted_by || '—'}</  span>
                      </div>

                      <div style={{display: 'flex', gap: '8px', flexWrap: 'wrap'}}>
                        <button
                            onClick={() => openEditRepairDialog(repair)}
                            disabled={loading}
                            style={{
                              flex: 1,
                              minWidth: '80px',
                              padding: '8px 12px',
                              background: loading ? '#9ca3af' : '#f59e0b',
                              color: 'white',
                              border: 'none',
                              borderRadius: '5px',
                              cursor: loading ? 'not-allowed' : 'pointer',
                              fontWeight: '600',
                              fontSize: '13px'
                            }}
                        >
                          <Edit size={14} style={{display: 'inline', marginRight: '5px', verticalAlign: 'middle'}}/>
                          Редактировать
                        </button>
                        <button
                            onClick={() => printRepairLabel(repair)}
                            disabled={printingRepair === repair.id}
                            style={{
                              flex: 1,
                              minWidth: '80px',
                              padding: '8px 12px',
                              background: printingRepair === repair.id ? '#9ca3af' : '#3b82f6',
                              color: 'white',
                              border: 'none',
                              borderRadius: '5px',
                              cursor: printingRepair === repair.id ? 'not-allowed' : 'pointer',
                              fontWeight: '600',
                              fontSize: '13px'
                            }}
                        >
                          <Printer size={14} style={{display: 'inline', marginRight: '5px', verticalAlign: 'middle'}}/>
                          Печать
                        </button>
                        <button
                            onClick={() => transferRepair(repair.id)}
                            disabled={loading}
                            style={{
                              flex: 1,
                              minWidth: '80px',
                              padding: '8px 12px',
                              background: loading ? '#9ca3af' : '#10b981',
                              color: 'white',
                              border: 'none',
                              borderRadius: '5px',
                              cursor: loading ? 'not-allowed' : 'pointer',
                              fontWeight: '600',
                              fontSize: '13px'
                            }}
                        >
                          <Trash2 size={14} style={{display: 'inline', marginRight: '5px', verticalAlign: 'middle'}}/>
                          Передал
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>
      )}

      {/* Manage Customers Interface */}
      {activeTab === 'customers' && (
          <div style={{
            background: 'white',
            padding: '30px',
            paddingTop: '0px',
            borderRadius: '8px',
            boxShadow: '0 1px 3px rgba(0,0,0,0.1)'
          }}>
            <h3 style={{marginBottom: '20px', color: '#1f2937'}}>Управление клиентами</h3>
            {customers.length === 0 ? (
            <p style={{ color: '#6b7280', fontStyle: 'italic' }}>Клиенты не найдены</p>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
              {customers.map(customer => (
                <div
                  key={customer.id}
                  style={{
                    padding: '15px',
                    border: '1px solid #e5e7eb',
                    borderRadius: '5px',
                    background: '#f9fafb'
                  }}
                >
                  <div style={{ marginBottom: '8px' }}>
                    <strong style={{ color: '#374151' }}>Name:</strong>{' '}
                    <span style={{ color: '#1f2937' }}>{customer.name}</span>
                  </div>
                  <div style={{ marginBottom: '12px' }}>
                    <strong style={{ color: '#374151' }}>Phone:</strong>{' '}
                    <span style={{ color: '#1f2937' }}>{customer.phone}</span>
                  </div>
                  
                  <div style={{ display: 'flex', gap: '10px', flexWrap: 'wrap' }}>
                    <button
                      onClick={() => openEditCustomerDialog(customer)}
                      disabled={loading}
                      style={{
                        flex: 1,
                        minWidth: '100px',
                        padding: '8px 12px',
                        background: loading ? '#9ca3af' : '#f59e0b',
                        color: 'white',
                        border: 'none',
                        borderRadius: '5px',
                        cursor: loading ? 'not-allowed' : 'pointer',
                        fontWeight: '600',
                        fontSize: '13px'
                      }}
                    >
                      <Edit size={14} style={{ display: 'inline', marginRight: '5px', verticalAlign: 'middle' }} />
                      Редактировать
                    </button>
                    <button
                      onClick={() => deleteCustomer(customer.id)}
                      disabled={loading}
                      style={{
                        flex: 1,
                        minWidth: '100px',
                        padding: '8px 12px',
                        background: loading ? '#9ca3af' : '#ef4444',
                        color: 'white',
                        border: 'none',
                        borderRadius: '5px',
                        cursor: loading ? 'not-allowed' : 'pointer',
                        fontWeight: '600',
                        fontSize: '13px'
                      }}
                    >
                      <Trash2 size={14} style={{ display: 'inline', marginRight: '5px', verticalAlign: 'middle' }} />
                      Удалить
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {activeTab === 'transferred' && (
          <div style={{ background: 'white', padding: '30px', paddingTop: '0px', borderRadius: '8px', boxShadow: '0 1px 3px rgba(0,0,0,0.1)' }}>
            <h3 style={{ marginBottom: '20px', color: '#1f2937' }}>Переданные техники</h3>

            <div style={{ marginBottom: '20px' }}>
              <input
                  type="text"
                  placeholder="Поиск по имени, телефону, технике или проблеме..."
                  value={searchTransferred}
                  onChange={(e) => setSearchTransferred(e.target.value)}
                  style={{ width: '100%', padding: '10px', border: '1px solid #d1d5db', borderRadius: '5px', fontSize: '14px' }}
              />
            </div>

            {loading ? (
                <p style={{ color: '#6b7280' }}>Загрузка...</p>
            ) : transferredRepairs.length === 0 ? (
                <p style={{ color: '#6b7280', fontStyle: 'italic' }}>Переданных ремонтов нет.</p>
            ) : (
                <div style={{ display: 'flex', flexDirection: 'column', gap: '15px' }}>
                  {transferredRepairs.map(r => (
                      <div key={r.id} style={{
                        padding: '15px',
                        border: '1px solid #e5e7eb',
                        borderRadius: '5px',
                        background: '#f9fafb'
                      }}>
                        <div><strong>Клиент:</strong> {r.customer_name} ({r.customer_phone})</div>
                        <div><strong>Техника:</strong> {r.item_name}</div>
                        <div><strong>Проблема:</strong> {r.problem}</div>
                        <div><strong>Принял:</strong> {r.accepted_by || '—'}</div>
                        <div><strong>Дата:</strong> {new Date(r.date).toLocaleString()}</div>
                      </div>
                  ))}
                </div>
            )}
          </div>
      )}


      {/* Customer Select Dialog */}
      {showCustomerSelect && (
        <div style={{
          position: 'fixed',
          top: 0,
          left: 0,
          right: 0,
          bottom: 0,
          background: 'rgba(0,0,0,0.5)',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          zIndex: 1000,
          padding: '20px'
        }}>
          <div style={{
            background: 'white',
            padding: '20px',
            borderRadius: '8px',
            boxShadow: '0 10px 25px rgba(0,0,0,0.2)',
            width: '100%',
            maxWidth: '500px',
            maxHeight: '80vh',
            display: 'flex',
            flexDirection: 'column'
          }}>
            <h3 style={{ marginBottom: '15px', color: '#1f2937', fontSize: '18px' }}>Выбрать клиента</h3>
            
            {customers.length === 0 ? (
              <p style={{ color: '#6b7280', fontStyle: 'italic', marginBottom: '15px' }}>Клиенты не найдены</p>
            ) : (
              <div style={{ 
                display: 'flex', 
                flexDirection: 'column', 
                gap: '8px', 
                marginBottom: '15px',
                overflowY: 'auto',
                flex: 1
              }}>
                {customers.map(customer => (
                  <button
                    key={customer.id}
                    onClick={() => handleCustomerSelect(customer)}
                    style={{
                      padding: '12px',
                      background: '#f9fafb',
                      border: '1px solid #e5e7eb',
                      borderRadius: '5px',
                      cursor: 'pointer',
                      textAlign: 'left'
                    }}
                  >
                    <div style={{ fontWeight: '600', color: '#1f2937', fontSize: '15px' }}>{customer.name}</div>
                    <div style={{ fontSize: '13px', color: '#6b7280', marginTop: '4px' }}>{customer.phone}</div>
                  </button>
                ))}
              </div>
            )}
            
            <button
              onClick={() => setShowCustomerSelect(false)}
              style={{
                width: '100%',
                padding: '12px',
                background: '#6b7280',
                color: 'white',
                border: 'none',
                borderRadius: '5px',
                cursor: 'pointer',
                fontWeight: '600',
                fontSize: '14px'
              }}
            >
              Cancel
            </button>
          </div>
        </div>
      )}

      {/* Edit Repair Dialog */}
      {showEditRepairDialog && (
        <div style={{
          position: 'fixed',
          top: 0,
          left: 0,
          right: 0,
          bottom: 0,
          background: 'rgba(0,0,0,0.5)',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          zIndex: 1000,
          padding: '20px'
        }}>
          <div style={{
            background: 'white',
            padding: '20px',
            borderRadius: '8px',
            boxShadow: '0 10px 25px rgba(0,0,0,0.2)',
            width: '100%',
            maxWidth: '500px'
          }}>
            <h3 style={{marginBottom: '20px', color: '#1f2937'}}>Редактировать элемент техника</h3>

            <div style={{marginBottom: '15px'}}>
              <label style={{display: 'block', marginBottom: '5px', fontWeight: '600', color: '#374151'}}>
                Название техника
              </label>
              <input
                  type="text"
                  list="edit-item-names"
                  value={editRepairData.itemName}
                  onChange={(e) => setEditRepairData(prev => ({...prev, itemName: e.target.value}))}
                  style={{
                    width: '100%',
                    padding: '10px',
                    border: '1px solid #d1d5db',
                    borderRadius: '5px',
                    fontSize: '14px'
                  }}
                  placeholder="Введите название техники"
              />
              <datalist id="edit-item-names">
                {items.map(i => <option key={i.id} value={i.name}/>)}
              </datalist>
            </div>

            <div style={{marginBottom: '20px'}}>
              <label style={{display: 'block', marginBottom: '5px', fontWeight: '600', color: '#374151'}}>
                Проблема
              </label>
              <textarea
                  value={editRepairData.problem}
                  onChange={(e) => setEditRepairData(prev => ({...prev, problem: e.target.value}))}
                  style={{
                    width: '100%',
                    padding: '10px',
                    border: '1px solid #d1d5db',
                    borderRadius: '5px',
                    fontSize: '14px',
                    minHeight: '80px'
                  }}
                  placeholder="Опишите проблему"
              />
            </div>

            <div style={{marginBottom: '20px'}}>
              <label style={{display: 'block', marginBottom: '5px', fontWeight: '600', color: '#374151'}}>
                Принял
              </label>
              <select
                  value={editRepairData.acceptedBy || ''}
                  onChange={(e) => setEditRepairData(prev => ({...prev, acceptedBy: e.target.value}))}
                  style={{
                    width: '100%',
                    padding: '10px',
                    border: '1px solid #d1d5db',
                    borderRadius: '5px',
                    fontSize: '14px'
                  }}
              >
                <option value="">-- Выберите пользователя --</option>
                {users.map(u => (
                    <option key={u.id} value={u.name}>{u.name}</option>
                ))}
              </select>
            </div>

            <div style={{display: 'flex', gap: '10px'}}>
              <button
                  onClick={saveRepairEdit}
                  disabled={loading}
                  style={{
                    flex: 1,
                    padding: '10px',
                    background: loading ? '#9ca3af' : '#10b981',
                    color: 'white',
                    border: 'none',
                    borderRadius: '5px',
                    cursor: loading ? 'not-allowed' : 'pointer',
                    fontWeight: '600'
                  }}
              >
                Сохранять
              </button>
              <button
                  onClick={() => setShowEditRepairDialog(false)}
                  disabled={loading}
                  style={{
                    flex: 1,
                    padding: '10px',
                    background: loading ? '#9ca3af' : '#6b7280',
                    color: 'white',
                    border: 'none',
                    borderRadius: '5px',
                    cursor: loading ? 'not-allowed' : 'pointer',
                    fontWeight: '600'
                  }}
              >
                Отмена
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Edit Customer Dialog */}
      {showEditCustomerDialog && (
          <div style={{
            position: 'fixed',
            top: 0,
            left: 0,
            right: 0,
            bottom: 0,
            background: 'rgba(0,0,0,0.5)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            zIndex: 1000,
            padding: '20px'
          }}>
            <div style={{
              background: 'white',
              padding: '20px',
              borderRadius: '8px',
              boxShadow: '0 10px 25px rgba(0,0,0,0.2)',
            width: '100%',
            maxWidth: '500px'
          }}>
            <h3 style={{ marginBottom: '20px', color: '#1f2937' }}>Редактировать клиента</h3>
            
            <div style={{ marginBottom: '15px' }}>
              <label style={{ display: 'block', marginBottom: '5px', fontWeight: '600', color: '#374151' }}>
                Имя клиента
              </label>
              <input
                type="text"
                value={editCustomerData.name}
                onChange={(e) => setEditCustomerData(prev => ({ ...prev, name: e.target.value }))}
                style={{ width: '100%', padding: '10px', border: '1px solid #d1d5db', borderRadius: '5px', fontSize: '14px' }}
                placeholder="Enter customer name"
              />
            </div>

            <div style={{ marginBottom: '20px' }}>
              <label style={{ display: 'block', marginBottom: '5px', fontWeight: '600', color: '#374151' }}>
                Номер телефона
              </label>
              <input
                type="tel"
                value={editCustomerData.phone}
                onChange={(e) => setEditCustomerData(prev => ({ ...prev, phone: e.target.value }))}
                style={{ width: '100%', padding: '10px', border: '1px solid #d1d5db', borderRadius: '5px', fontSize: '14px' }}
                placeholder="Enter phone number"
              />
            </div>

            <div style={{ display: 'flex', gap: '10px' }}>
              <button
                onClick={saveCustomerEdit}
                disabled={loading}
                style={{
                  flex: 1,
                  padding: '10px',
                  background: loading ? '#9ca3af' : '#10b981',
                  color: 'white',
                  border: 'none',
                  borderRadius: '5px',
                  cursor: loading ? 'not-allowed' : 'pointer',
                  fontWeight: '600'
                }}
              >
                Сохранять
              </button>
              <button
                onClick={() => setShowEditCustomerDialog(false)}
                disabled={loading}
                style={{
                  flex: 1,
                  padding: '10px',
                  background: loading ? '#9ca3af' : '#6b7280',
                  color: 'white',
                  border: 'none',
                  borderRadius: '5px',
                  cursor: loading ? 'not-allowed' : 'pointer',
                  fontWeight: '600'
                }}
              >
                Отмена
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Print Dialog */}
      {showPrintDialog && (
        <div style={{
          position: 'fixed',
          top: 0,
          left: 0,
          right: 0,
          bottom: 0,
          background: 'rgba(0,0,0,0.5)',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          zIndex: 1000
        }}>
          <div style={{
            background: 'white',
            padding: '30px',
            borderRadius: '8px',
            boxShadow: '0 10px 25px rgba(0,0,0,0.2)',
            minWidth: '300px'
          }}>
            <h3 style={{ marginBottom: '20px', color: '#1f2937' }}>Печать этикеток</h3>
            <label style={{ display: 'block', marginBottom: '10px', fontWeight: '600', color: '#374151' }}>
              Количество копии:
            </label>
            <input
              type="number"
              min="1"
              max="10"
              value={printCopies}
              onChange={(e) => setPrintCopies(Number(e.target.value))}
              style={{ width: '100%', padding: '10px', border: '1px solid #d1d5db', borderRadius: '5px', fontSize: '14px', marginBottom: '20px' }}
            />
            <div style={{ display: 'flex', gap: '10px' }}>
              <button
                onClick={executePrint}
                disabled={loading}
                style={{
                  flex: 1,
                  padding: '10px',
                  background: loading ? '#9ca3af' : '#3b82f6',
                  color: 'white',
                  border: 'none',
                  borderRadius: '5px',
                  cursor: loading ? 'not-allowed' : 'pointer',
                  fontWeight: '600'
                }}
              >
                OK
              </button>
              <button
                onClick={() => {
                  setShowPrintDialog(false);
                  setPrintCopies(1);
                }}
                disabled={loading}
                style={{
                  flex: 1,
                  padding: '10px',
                  background: loading ? '#9ca3af' : '#6b7280',
                  color: 'white',
                  border: 'none',
                  borderRadius: '5px',
                  cursor: loading ? 'not-allowed' : 'pointer',
                  fontWeight: '600'
                }}
              >
                Отмена
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default RepairShopApp;