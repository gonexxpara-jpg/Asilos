"""Kill Zone Management.

Defines and manages trading kill zones - optimal times for 
trading based on institutional activity patterns.
"""
from datetime import datetime
from typing import Dict, List


# Simple utility function
def killzone(hour: int) -> bool:
    """Quick check if hour is within a kill zone (London or NY)."""
    return hour in range(7, 10) or hour in range(13, 16)


class KillZone:
    """Trading kill zone manager."""
    
    # Default kill zones (hours in UTC)
    DEFAULT_ZONES = {
        "london_open": (7, 10),     # 7-10 AM UTC
        "ny_open": (13, 16),        # 1-4 PM UTC
        "london_ny_overlap": (13, 16)  # Overlap period
    }
    
    def __init__(self, custom_zones: Dict[str, tuple] = None, extended: bool = True):
        """Initialize Kill Zone manager.
        
        Args:
            custom_zones: Custom kill zone definitions
            extended: If True, extend zones for more trading opportunities
        """
        self.zones = custom_zones or self.DEFAULT_ZONES
        self.extended = extended
    
    def is_kill_zone(self, hour: int) -> bool:
        """Check if current hour is within a kill zone.
        
        Args:
            hour: Hour in UTC (0-23)
            
        Returns:
            True if within a kill zone, False otherwise
        """
        if self.extended:
            # Extended hours for more trading (7 AM - 5 PM UTC)
            return hour in range(7, 17)
        
        for zone_start, zone_end in self.zones.values():
            if zone_start <= hour < zone_end:
                return True
        
        return False
    
    def get_current_zone(self, hour: int) -> Dict:
        """Get information about the current trading zone.
        
        Args:
            hour: Hour in UTC (0-23)
            
        Returns:
            Dict with zone name, activity level, and next zone info
        """
        zone_info = {
            "is_kill_zone": self.is_kill_zone(hour),
            "zone_name": None,
            "activity_level": "LOW",
            "next_zone": None,
            "hours_to_next": None
        }
        
        # Identify current zone
        if 0 <= hour < 7:
            zone_info["zone_name"] = "Asian Session"
            zone_info["activity_level"] = "LOW"
            zone_info["next_zone"] = "London Open"
            zone_info["hours_to_next"] = 7 - hour
        elif 7 <= hour < 10:
            zone_info["zone_name"] = "London Open Kill Zone"
            zone_info["activity_level"] = "HIGH"
        elif 10 <= hour < 13:
            zone_info["zone_name"] = "Mid-Session"
            zone_info["activity_level"] = "MEDIUM"
            zone_info["next_zone"] = "NY Open"
            zone_info["hours_to_next"] = 13 - hour
        elif 13 <= hour < 16:
            zone_info["zone_name"] = "NY Open Kill Zone"
            zone_info["activity_level"] = "VERY_HIGH"
        elif 16 <= hour < 20:
            zone_info["zone_name"] = "NY Close"
            zone_info["activity_level"] = "MEDIUM"
        else:
            zone_info["zone_name"] = "Off Hours"
            zone_info["activity_level"] = "VERY_LOW"
            zone_info["next_zone"] = "Asian Session"
            zone_info["hours_to_next"] = 24 - hour if hour > 0 else 0
        
        return zone_info
    
    def get_all_zones(self) -> List[Dict]:
        """Get all defined kill zones.
        
        Returns:
            List of zone definitions
        """
        return [
            {"name": name, "start": start, "end": end}
            for name, (start, end) in self.zones.items()
        ]
