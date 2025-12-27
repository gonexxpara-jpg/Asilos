"""Kafka Message Bus Module.

Provides event-driven messaging for:
- Trade events
- Signal broadcasts
- System notifications
- Audit events

Note: This is a placeholder implementation.
For production, install aiokafka and configure Kafka cluster.
"""
import logging
import asyncio
from typing import Callable, Dict, List, Optional
from datetime import datetime, timezone
import json

logger = logging.getLogger(__name__)

# Try to import kafka
try:
    from kafka import KafkaProducer
    KAFKA_AVAILABLE = True
except ImportError:
    KAFKA_AVAILABLE = False
    KafkaProducer = None

# Global producer (lazy init)
_kafka_producer = None


def get_producer():
    """Get Kafka producer (lazy initialization)."""
    global _kafka_producer
    if _kafka_producer is None and KAFKA_AVAILABLE:
        try:
            _kafka_producer = KafkaProducer(
                value_serializer=lambda v: json.dumps(v).encode('utf-8')
            )
        except Exception:
            pass
    return _kafka_producer


# Simple publish function
def publish(topic: str, data: dict) -> bool:
    """Publish message to Kafka topic.
    
    Args:
        topic: Kafka topic name
        data: Data to publish (dict)
        
    Returns:
        True if published successfully, False otherwise
    """
    producer = get_producer()
    if producer:
        try:
            producer.send(topic, data)
            return True
        except Exception:
            pass
    return False


class KafkaBus:
    """Kafka message bus client wrapper."""
    
    TOPICS = [
        "trades",
        "signals",
        "alerts",
        "audit",
        "notifications"
    ]
    
    def __init__(self, bootstrap_servers: str = None):
        """Initialize Kafka Bus.
        
        Args:
            bootstrap_servers: Kafka server addresses
        """
        self.servers = bootstrap_servers
        self._producer = None
        self._consumers: Dict[str, List[Callable]] = {topic: [] for topic in self.TOPICS}
        self._message_queue: Dict[str, List[dict]] = {topic: [] for topic in self.TOPICS}
        
        logger.info("Kafka bus initialized (mock mode)")
    
    async def connect(self):
        """Connect to Kafka cluster."""
        # Placeholder for actual Kafka connection
        logger.info("Kafka connection established (mock)")
    
    async def disconnect(self):
        """Disconnect from Kafka."""
        logger.info("Kafka disconnected")
    
    async def publish(self, topic: str, message: dict, key: str = None):
        """Publish message to topic.
        
        Args:
            topic: Topic name
            message: Message dict
            key: Optional message key for partitioning
        """
        if topic not in self.TOPICS:
            logger.warning(f"Unknown topic: {topic}")
            return
        
        full_message = {
            "payload": message,
            "timestamp": datetime.now(timezone.utc).isoformat(),
            "key": key
        }
        
        # Store in queue
        self._message_queue[topic].append(full_message)
        
        # Keep only last 1000 messages per topic
        if len(self._message_queue[topic]) > 1000:
            self._message_queue[topic] = self._message_queue[topic][-1000:]
        
        # Notify subscribers
        for callback in self._consumers[topic]:
            try:
                if asyncio.iscoroutinefunction(callback):
                    await callback(full_message)
                else:
                    callback(full_message)
            except Exception as e:
                logger.error(f"Consumer callback error: {e}")
        
        logger.debug(f"Published to {topic}: {message}")
    
    def subscribe(self, topic: str, callback: Callable):
        """Subscribe to a topic.
        
        Args:
            topic: Topic name
            callback: Callback function for messages
        """
        if topic not in self.TOPICS:
            logger.warning(f"Unknown topic: {topic}")
            return
        
        self._consumers[topic].append(callback)
        logger.info(f"Subscribed to topic: {topic}")
    
    def unsubscribe(self, topic: str, callback: Callable):
        """Unsubscribe from a topic.
        
        Args:
            topic: Topic name
            callback: Callback to remove
        """
        if callback in self._consumers.get(topic, []):
            self._consumers[topic].remove(callback)
    
    def get_messages(self, topic: str, limit: int = 100) -> List[dict]:
        """Get recent messages from a topic.
        
        Args:
            topic: Topic name
            limit: Maximum messages to return
            
        Returns:
            List of messages
        """
        return self._message_queue.get(topic, [])[-limit:]
    
    # Convenience methods for common events
    
    async def emit_trade_event(self, trade: dict, event_type: str):
        """Emit trade event.
        
        Args:
            trade: Trade data
            event_type: Event type (opened, closed, modified)
        """
        await self.publish("trades", {
            "event": event_type,
            "trade": trade
        }, key=trade.get("id"))
    
    async def emit_signal(self, signal: dict):
        """Emit trading signal.
        
        Args:
            signal: Signal data
        """
        await self.publish("signals", {
            "event": "new_signal",
            "signal": signal
        }, key=signal.get("symbol"))
    
    async def emit_alert(self, user_id: str, alert_type: str, message: str):
        """Emit user alert.
        
        Args:
            user_id: Target user
            alert_type: Alert type
            message: Alert message
        """
        await self.publish("alerts", {
            "user_id": user_id,
            "type": alert_type,
            "message": message
        }, key=user_id)
    
    async def emit_notification(self, user_id: str, title: str, body: str):
        """Emit notification.
        
        Args:
            user_id: Target user
            title: Notification title
            body: Notification body
        """
        await self.publish("notifications", {
            "user_id": user_id,
            "title": title,
            "body": body
        }, key=user_id)
