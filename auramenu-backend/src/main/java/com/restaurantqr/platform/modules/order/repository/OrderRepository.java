package com.restaurantqr.platform.modules.order.repository;

import com.restaurantqr.platform.modules.order.entity.Order;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.List;

@Repository
public interface OrderRepository extends JpaRepository<Order, Long> {

    // Guest: fetch order history by phone + restaurant
    List<Order> findByGuestPhoneAndRestaurantIdOrderByPlacedAtDesc(
        String guestPhone, Long restaurantId
    );

    // Chef: fetch all orders for a restaurant (newest first)
    List<Order> findByRestaurantIdOrderByPlacedAtDesc(Long restaurantId);

    // Chef: fetch only active orders (pending + preparing)
    List<Order> findByRestaurantIdAndStatusInOrderByPlacedAtAsc(
        Long restaurantId, List<Order.OrderStatus> statuses
    );
}
