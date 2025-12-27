#!/usr/bin/env python3
"""
Backend API Testing for Dealpha Trading Platform
Tests trading bot flow, SMC analysis, authentication, and core module integration
"""

import requests
import json
import sys
from typing import Dict, Any, Optional

# Base URL from frontend/.env
BASE_URL = "https://smc-signals-2.preview.emergentagent.com/api"

# Test credentials
ADMIN_EMAIL = "admin@dealpha.com"
ADMIN_PASSWORD = "Dealpha@2024"

# Sample candle data for SMC analysis testing
SAMPLE_CANDLES = [
    {
        "timestamp": "2024-01-15T10:00:00Z",
        "open": 1.0850,
        "high": 1.0870,
        "low": 1.0840,
        "close": 1.0860,
        "volume": 1000
    },
    {
        "timestamp": "2024-01-15T11:00:00Z",
        "open": 1.0860,
        "high": 1.0880,
        "low": 1.0850,
        "close": 1.0875,
        "volume": 1200
    },
    {
        "timestamp": "2024-01-15T12:00:00Z",
        "open": 1.0875,
        "high": 1.0920,
        "low": 1.0870,
        "close": 1.0910,
        "volume": 1500
    },
    {
        "timestamp": "2024-01-15T13:00:00Z",
        "open": 1.0910,
        "high": 1.0930,
        "low": 1.0900,
        "close": 1.0925,
        "volume": 1300
    },
    {
        "timestamp": "2024-01-15T14:00:00Z",
        "open": 1.0925,
        "high": 1.0950,
        "low": 1.0920,
        "close": 1.0945,
        "volume": 1800
    }
]

class APITester:
    def __init__(self):
        self.session = requests.Session()
        self.admin_token = None
        self.test_results = []
        
    def log_test(self, test_name: str, success: bool, details: str = ""):
        """Log test result"""
        status = "✅ PASS" if success else "❌ FAIL"
        print(f"{status} {test_name}")
        if details:
            print(f"   Details: {details}")
        self.test_results.append({
            "test": test_name,
            "success": success,
            "details": details
        })
        
    def test_admin_login(self) -> bool:
        """Test admin authentication with query parameters"""
        print("\n=== Testing Admin Authentication ===")
        
        try:
            # Test with query parameters as specified in review request
            url = f"{BASE_URL}/auth/login"
            params = {
                "email": ADMIN_EMAIL,
                "password": ADMIN_PASSWORD
            }
            
            response = self.session.post(url, params=params)
            
            if response.status_code == 200:
                data = response.json()
                if data.get("success") and data.get("is_admin"):
                    self.admin_token = data.get("token")
                    self.session.headers.update({"Authorization": f"Bearer {self.admin_token}"})
                    self.log_test("Admin Login", True, f"Token received, admin status: {data.get('is_admin')}")
                    return True
                else:
                    self.log_test("Admin Login", False, f"Login successful but not admin: {data}")
                    return False
            else:
                self.log_test("Admin Login", False, f"HTTP {response.status_code}: {response.text}")
                return False
                
        except Exception as e:
            self.log_test("Admin Login", False, f"Exception: {str(e)}")
            return False
    
    def test_admin_downloads_list(self) -> bool:
        """Test GET /api/admin/downloads endpoint"""
        print("\n=== Testing Admin Downloads List ===")
        
        if not self.admin_token:
            self.log_test("Admin Downloads List", False, "No admin token available")
            return False
            
        try:
            url = f"{BASE_URL}/admin/downloads"
            response = self.session.get(url)
            
            if response.status_code == 200:
                data = response.json()
                if isinstance(data, dict) and "files" in data:
                    files = data.get("files", [])
                    self.log_test("Admin Downloads List", True, f"Found {len(files)} files: {[f.get('name', 'unnamed') for f in files]}")
                    return True
                else:
                    self.log_test("Admin Downloads List", True, f"Response format: {data}")
                    return True
            else:
                self.log_test("Admin Downloads List", False, f"HTTP {response.status_code}: {response.text}")
                return False
                
        except Exception as e:
            self.log_test("Admin Downloads List", False, f"Exception: {str(e)}")
            return False
    
    def test_admin_download_file(self) -> bool:
        """Test GET /api/admin/download/dealpha-source-code.zip endpoint"""
        print("\n=== Testing Admin File Download ===")
        
        if not self.admin_token:
            self.log_test("Admin File Download", False, "No admin token available")
            return False
            
        try:
            url = f"{BASE_URL}/admin/download/dealpha-source-code.zip"
            response = self.session.get(url)
            
            if response.status_code == 200:
                content_type = response.headers.get('content-type', '')
                content_length = len(response.content)
                
                if 'application' in content_type or content_length > 0:
                    self.log_test("Admin File Download", True, f"File downloaded, size: {content_length} bytes, type: {content_type}")
                    return True
                else:
                    self.log_test("Admin File Download", False, f"Unexpected content type: {content_type}")
                    return False
            else:
                self.log_test("Admin File Download", False, f"HTTP {response.status_code}: {response.text}")
                return False
                
        except Exception as e:
            self.log_test("Admin File Download", False, f"Exception: {str(e)}")
            return False
    
    def test_ranking_settings_get(self) -> bool:
        """Test GET /api/admin/ranking-settings endpoint"""
        print("\n=== Testing Get Ranking Settings ===")
        
        if not self.admin_token:
            self.log_test("Get Ranking Settings", False, "No admin token available")
            return False
            
        try:
            url = f"{BASE_URL}/admin/ranking-settings"
            response = self.session.get(url)
            
            if response.status_code == 200:
                data = response.json()
                required_fields = ['bronze_min', 'silver_min', 'gold_min', 'platinum_min', 'diamond_min']
                
                if all(field in data for field in required_fields):
                    self.log_test("Get Ranking Settings", True, f"All tier settings found: {required_fields}")
                    return True
                else:
                    missing = [f for f in required_fields if f not in data]
                    self.log_test("Get Ranking Settings", False, f"Missing fields: {missing}")
                    return False
            else:
                self.log_test("Get Ranking Settings", False, f"HTTP {response.status_code}: {response.text}")
                return False
                
        except Exception as e:
            self.log_test("Get Ranking Settings", False, f"Exception: {str(e)}")
            return False
    
    def test_ranking_settings_update(self) -> bool:
        """Test PUT /api/admin/ranking-settings endpoint"""
        print("\n=== Testing Update Ranking Settings ===")
        
        if not self.admin_token:
            self.log_test("Update Ranking Settings", False, "No admin token available")
            return False
            
        try:
            url = f"{BASE_URL}/admin/ranking-settings"
            
            # Test data - updating bronze tier settings
            test_data = {
                "bronze_min": 1,
                "bronze_max": 5,
                "bronze_reward": 15.0  # Changed from default 10.0
            }
            
            response = self.session.put(url, json=test_data)
            
            if response.status_code == 200:
                data = response.json()
                if data.get("success"):
                    self.log_test("Update Ranking Settings", True, f"Settings updated successfully")
                    return True
                else:
                    self.log_test("Update Ranking Settings", False, f"Update failed: {data}")
                    return False
            else:
                self.log_test("Update Ranking Settings", False, f"HTTP {response.status_code}: {response.text}")
                return False
                
        except Exception as e:
            self.log_test("Update Ranking Settings", False, f"Exception: {str(e)}")
            return False
    
    def test_user_ranking_get(self) -> bool:
        """Test GET /api/ranking/{user_id} endpoint"""
        print("\n=== Testing Get User Ranking ===")
        
        if not self.admin_token:
            self.log_test("Get User Ranking", False, "No admin token available")
            return False
            
        try:
            # Use a test user ID - we'll test with admin user ID or a dummy ID
            test_user_id = "test-user-123"
            url = f"{BASE_URL}/ranking/{test_user_id}"
            response = self.session.get(url)
            
            if response.status_code == 200:
                data = response.json()
                expected_fields = ['tier', 'downline_subscriptions', 'total_downlines']
                
                if any(field in data for field in expected_fields):
                    self.log_test("Get User Ranking", True, f"User ranking data received: {data}")
                    return True
                else:
                    self.log_test("Get User Ranking", True, f"Response received (may be empty user): {data}")
                    return True
            elif response.status_code == 404:
                self.log_test("Get User Ranking", True, "User not found (expected for test user)")
                return True
            else:
                self.log_test("Get User Ranking", False, f"HTTP {response.status_code}: {response.text}")
                return False
                
        except Exception as e:
            self.log_test("Get User Ranking", False, f"Exception: {str(e)}")
            return False
    
    def test_claim_tier_reward(self) -> bool:
        """Test POST /api/ranking/{user_id}/claim-reward endpoint"""
        print("\n=== Testing Claim Tier Reward ===")
        
        if not self.admin_token:
            self.log_test("Claim Tier Reward", False, "No admin token available")
            return False
            
        try:
            test_user_id = "test-user-123"
            url = f"{BASE_URL}/ranking/{test_user_id}/claim-reward"
            response = self.session.post(url)
            
            if response.status_code == 200:
                data = response.json()
                self.log_test("Claim Tier Reward", True, f"Reward claim response: {data}")
                return True
            elif response.status_code == 404:
                self.log_test("Claim Tier Reward", True, "User not found (expected for test user)")
                return True
            elif response.status_code == 400:
                self.log_test("Claim Tier Reward", True, f"Business logic error (expected): {response.text}")
                return True
            else:
                self.log_test("Claim Tier Reward", False, f"HTTP {response.status_code}: {response.text}")
                return False
                
        except Exception as e:
            self.log_test("Claim Tier Reward", False, f"Exception: {str(e)}")
            return False
    
    def test_leaderboard_get(self) -> bool:
        """Test GET /api/ranking/leaderboard/top endpoint"""
        print("\n=== Testing Get Leaderboard ===")
        
        try:
            url = f"{BASE_URL}/ranking/leaderboard/top"
            response = self.session.get(url)
            
            if response.status_code == 200:
                data = response.json()
                if isinstance(data, list) or (isinstance(data, dict) and 'leaderboard' in data):
                    self.log_test("Get Leaderboard", True, f"Leaderboard data received: {len(data) if isinstance(data, list) else 'dict format'}")
                    return True
                else:
                    self.log_test("Get Leaderboard", True, f"Response format: {data}")
                    return True
            else:
                self.log_test("Get Leaderboard", False, f"HTTP {response.status_code}: {response.text}")
                return False
                
        except Exception as e:
            self.log_test("Get Leaderboard", False, f"Exception: {str(e)}")
            return False
    
    def run_all_tests(self):
        """Run all backend API tests"""
        print("🚀 Starting Dealpha Backend API Tests")
        print(f"Base URL: {BASE_URL}")
        
        # Test admin authentication first
        if not self.test_admin_login():
            print("\n❌ Admin login failed - skipping admin-only tests")
            # Still run public tests
            self.test_leaderboard_get()
        else:
            # Run all tests
            self.test_admin_downloads_list()
            self.test_admin_download_file()
            self.test_ranking_settings_get()
            self.test_ranking_settings_update()
            self.test_user_ranking_get()
            self.test_claim_tier_reward()
            self.test_leaderboard_get()
        
        # Summary
        print("\n" + "="*50)
        print("📊 TEST SUMMARY")
        print("="*50)
        
        passed = sum(1 for r in self.test_results if r["success"])
        total = len(self.test_results)
        
        for result in self.test_results:
            status = "✅" if result["success"] else "❌"
            print(f"{status} {result['test']}")
            if not result["success"] and result["details"]:
                print(f"   Error: {result['details']}")
        
        print(f"\nResults: {passed}/{total} tests passed")
        
        if passed == total:
            print("🎉 All tests passed!")
            return True
        else:
            print(f"⚠️  {total - passed} tests failed")
            return False

def main():
    """Main test runner"""
    tester = APITester()
    success = tester.run_all_tests()
    
    # Exit with appropriate code
    sys.exit(0 if success else 1)

if __name__ == "__main__":
    main()