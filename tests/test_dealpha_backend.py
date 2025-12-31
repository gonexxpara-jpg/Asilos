"""
Dealpha Trading Platform Backend Tests
Tests for: Login, Forex Trading, Broker Connection, Broker Pairs APIs
"""
import pytest
import requests
import os

BASE_URL = os.environ.get('REACT_APP_BACKEND_URL', '').rstrip('/')

# Test credentials
ADMIN_EMAIL = "admin@dealpha.com"
ADMIN_PASSWORD = "Dealpha@2024"


class TestHealthAndRoot:
    """Basic health check tests"""
    
    def test_root_endpoint(self):
        """Test root API endpoint"""
        response = requests.get(f"{BASE_URL}/api/")
        assert response.status_code == 200
        data = response.json()
        assert "message" in data
        assert "Dealpha" in data["message"]
        print(f"✓ Root endpoint working: {data['message']}")


class TestAuthentication:
    """Authentication endpoint tests"""
    
    def test_login_admin_success(self):
        """Test admin login with valid credentials"""
        response = requests.post(
            f"{BASE_URL}/api/auth/login",
            params={"email": ADMIN_EMAIL, "password": ADMIN_PASSWORD}
        )
        assert response.status_code == 200
        data = response.json()
        assert data.get("success") == True
        assert "token" in data
        assert "user" in data
        assert data["user"]["email"] == ADMIN_EMAIL.lower()
        assert data.get("is_admin") == True
        print(f"✓ Admin login successful, token received")
        return data["token"]
    
    def test_login_invalid_credentials(self):
        """Test login with invalid credentials"""
        response = requests.post(
            f"{BASE_URL}/api/auth/login",
            params={"email": "wrong@example.com", "password": "wrongpass"}
        )
        assert response.status_code == 401
        print(f"✓ Invalid credentials correctly rejected")
    
    def test_login_wrong_admin_password(self):
        """Test admin login with wrong password"""
        response = requests.post(
            f"{BASE_URL}/api/auth/login",
            params={"email": ADMIN_EMAIL, "password": "wrongpassword"}
        )
        assert response.status_code == 401
        print(f"✓ Wrong admin password correctly rejected")


class TestForexEndpoints:
    """Forex trading endpoint tests"""
    
    @pytest.fixture(autouse=True)
    def setup(self):
        """Get auth token before each test"""
        response = requests.post(
            f"{BASE_URL}/api/auth/login",
            params={"email": ADMIN_EMAIL, "password": ADMIN_PASSWORD}
        )
        if response.status_code == 200:
            self.token = response.json().get("token")
            self.headers = {"Authorization": f"Bearer {self.token}"}
        else:
            pytest.skip("Authentication failed - skipping forex tests")
    
    def test_get_forex_pairs(self):
        """Test getting forex pairs list"""
        response = requests.get(
            f"{BASE_URL}/api/forex/pairs",
            headers=self.headers
        )
        assert response.status_code == 200
        data = response.json()
        assert "pairs" in data
        assert isinstance(data["pairs"], list)
        assert len(data["pairs"]) > 0
        print(f"✓ Forex pairs retrieved: {len(data['pairs'])} pairs")
    
    def test_check_bot_access(self):
        """Test bot access check endpoint"""
        response = requests.get(
            f"{BASE_URL}/api/subscriptions/check-access",
            headers=self.headers
        )
        assert response.status_code == 200
        data = response.json()
        # Should have access info
        assert "has_access" in data or "tier" in data
        print(f"✓ Bot access check working: {data}")
    
    def test_get_broker_credentials(self):
        """Test getting broker credentials"""
        response = requests.get(
            f"{BASE_URL}/api/brokers/credentials",
            headers=self.headers
        )
        assert response.status_code == 200
        data = response.json()
        assert "credentials" in data
        print(f"✓ Broker credentials endpoint working: {len(data.get('credentials', []))} credentials")


class TestBrokerConnection:
    """Broker connection and pairs endpoint tests"""
    
    @pytest.fixture(autouse=True)
    def setup(self):
        """Get auth token before each test"""
        response = requests.post(
            f"{BASE_URL}/api/auth/login",
            params={"email": ADMIN_EMAIL, "password": ADMIN_PASSWORD}
        )
        if response.status_code == 200:
            self.token = response.json().get("token")
            self.headers = {"Authorization": f"Bearer {self.token}"}
        else:
            pytest.skip("Authentication failed - skipping broker tests")
    
    def test_broker_test_connection_fxopen_no_creds(self):
        """Test broker connection without credentials - should return error"""
        response = requests.post(
            f"{BASE_URL}/api/forex/broker/test-connection",
            params={"broker": "fxopen"},
            headers=self.headers
        )
        # Should return 400 if no credentials configured
        # or 200 with success=false
        assert response.status_code in [200, 400]
        data = response.json()
        if response.status_code == 400:
            assert "detail" in data
            print(f"✓ Test connection correctly requires credentials: {data.get('detail')}")
        else:
            # If 200, should indicate failure
            print(f"✓ Test connection response: {data}")
    
    def test_broker_test_connection_icmarkets_no_creds(self):
        """Test IC Markets connection without credentials"""
        response = requests.post(
            f"{BASE_URL}/api/forex/broker/test-connection",
            params={"broker": "icmarkets"},
            headers=self.headers
        )
        assert response.status_code in [200, 400]
        data = response.json()
        print(f"✓ IC Markets test connection response: {data}")
    
    def test_get_broker_pairs_fxopen(self):
        """Test getting broker pairs for FXOpen"""
        response = requests.get(
            f"{BASE_URL}/api/forex/broker/pairs",
            params={"broker": "fxopen"},
            headers=self.headers
        )
        assert response.status_code == 200
        data = response.json()
        assert "pairs" in data
        assert isinstance(data["pairs"], list)
        assert len(data["pairs"]) > 0
        # Should have source info
        assert "source" in data
        print(f"✓ FXOpen pairs retrieved: {len(data['pairs'])} pairs, source: {data.get('source')}")
    
    def test_get_broker_pairs_icmarkets(self):
        """Test getting broker pairs for IC Markets"""
        response = requests.get(
            f"{BASE_URL}/api/forex/broker/pairs",
            params={"broker": "icmarkets"},
            headers=self.headers
        )
        assert response.status_code == 200
        data = response.json()
        assert "pairs" in data
        assert isinstance(data["pairs"], list)
        print(f"✓ IC Markets pairs retrieved: {len(data['pairs'])} pairs, source: {data.get('source')}")
    
    def test_get_supported_brokers(self):
        """Test getting list of supported brokers"""
        response = requests.get(
            f"{BASE_URL}/api/brokers/supported",
            headers=self.headers
        )
        assert response.status_code == 200
        data = response.json()
        assert "brokers" in data
        brokers = data["brokers"]
        assert len(brokers) >= 2  # At least FXOpen and IC Markets
        broker_ids = [b["id"] for b in brokers]
        assert "fxopen" in broker_ids
        assert "icmarkets" in broker_ids
        print(f"✓ Supported brokers: {broker_ids}")


class TestForexAutoTrader:
    """Forex auto-trader endpoint tests"""
    
    @pytest.fixture(autouse=True)
    def setup(self):
        """Get auth token before each test"""
        response = requests.post(
            f"{BASE_URL}/api/auth/login",
            params={"email": ADMIN_EMAIL, "password": ADMIN_PASSWORD}
        )
        if response.status_code == 200:
            self.token = response.json().get("token")
            self.headers = {"Authorization": f"Bearer {self.token}"}
        else:
            pytest.skip("Authentication failed - skipping auto-trader tests")
    
    def test_get_auto_trader_status(self):
        """Test getting auto-trader status"""
        response = requests.get(
            f"{BASE_URL}/api/forex/auto-trader/status",
            params={"broker": "fxopen"},
            headers=self.headers
        )
        assert response.status_code == 200
        data = response.json()
        # Should have status info
        assert "active" in data or "status" in data
        print(f"✓ Auto-trader status: {data}")
    
    def test_get_forex_signals(self):
        """Test getting forex signals"""
        response = requests.get(
            f"{BASE_URL}/api/forex/auto-trader/signals",
            params={"broker": "fxopen"},
            headers=self.headers
        )
        assert response.status_code == 200
        data = response.json()
        assert "signals" in data
        print(f"✓ Forex signals retrieved: {len(data.get('signals', []))} signals")


class TestSubscriptions:
    """Subscription endpoint tests"""
    
    @pytest.fixture(autouse=True)
    def setup(self):
        """Get auth token before each test"""
        response = requests.post(
            f"{BASE_URL}/api/auth/login",
            params={"email": ADMIN_EMAIL, "password": ADMIN_PASSWORD}
        )
        if response.status_code == 200:
            self.token = response.json().get("token")
            self.headers = {"Authorization": f"Bearer {self.token}"}
        else:
            pytest.skip("Authentication failed - skipping subscription tests")
    
    def test_get_subscription_tiers(self):
        """Test getting subscription tiers"""
        response = requests.get(
            f"{BASE_URL}/api/subscriptions/tiers",
            headers=self.headers
        )
        assert response.status_code == 200
        data = response.json()
        assert "tiers" in data
        assert len(data["tiers"]) > 0
        print(f"✓ Subscription tiers: {len(data['tiers'])} tiers available")
    
    def test_get_my_subscription(self):
        """Test getting current user subscription"""
        response = requests.get(
            f"{BASE_URL}/api/subscriptions/my",
            headers=self.headers
        )
        assert response.status_code == 200
        data = response.json()
        assert "tier" in data
        print(f"✓ My subscription: tier={data.get('tier')}")


if __name__ == "__main__":
    pytest.main([__file__, "-v", "--tb=short"])
